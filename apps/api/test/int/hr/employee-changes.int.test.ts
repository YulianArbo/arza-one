import {
  createdResponseSchema,
  downloadLinkResponseSchema,
  employeeChangeListSchema,
  hrCreatedResponseSchema,
} from '@arza/contracts';
import { describe, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';

// Cambios de datos protegidos (B36; B51, E5.2, decisiones 36 a 43): el valor nuevo viaja cifrado
// con su soporte en PDF; al aprobar queda aplicado en Terceros y el valor pedido se borra.

const scenario = new AccessScenario('cambios de expediente');
const path = '/v1/hr/me/change-requests';
const REASON = 'Actualización de mis datos personales.';

function hrPath(staff: Staff): string {
  return `/v1/hr/employees/${staff.workerEmployeeId}/change-requests`;
}

async function requestChange(staff: Staff, value: object, owner: Person = staff.worker) {
  const support = await availableFile(scenario, owner);
  return scenario.post(path, staff.worker.session, {
    value,
    support_file_id: support,
    reason: REASON,
  });
}

async function filed(staff: Staff, value: object): Promise<string> {
  const response = await requestChange(staff, value);
  expect(response.status, response.text).toBe(201);
  return hrCreatedResponseSchema.parse(response.body).id;
}

function decide(staff: Staff, id: string, decision: 'resolved' | 'rejected', version = 1) {
  return scenario
    .post(`${hrPath(staff)}/${id}/actions/decide`, staff.hr.session, {
      decision,
      response: 'Talento Humano revisó el soporte.',
    })
    .set('If-Match', '"' + String(version) + '"');
}

async function hrList(staff: Staff) {
  const response = await scenario.get(hrPath(staff), staff.hr.session);
  expect(response.status, response.text).toBe(200);
  return employeeChangeListSchema.parse(response.body).data;
}

async function partyOf(employeeId: string) {
  return scenario.inTenant(async (tx) => {
    const employee = await tx.hrEmployee.findUniqueOrThrow({ where: { id: employeeId } });
    return tx.party.findUniqueOrThrow({ where: { id: employee.partyId } });
  });
}

async function storedChange(id: string) {
  return scenario.inTenant((tx) => tx.hrEmployeeChange.findUniqueOrThrow({ where: { id } }));
}

/** Talento Humano ve el valor pedido y abre el soporte mientras la solicitud está abierta. */
async function expectOpenForHr(staff: Staff, id: string, value: object): Promise<void> {
  expect((await hrList(staff))[0]).toMatchObject({
    id,
    requested_value: value,
    has_support: true,
    applied_at: null,
  });
  const link = await scenario.post(`${hrPath(staff)}/${id}/support-link`, staff.hr.session, {});
  expect(link.status, link.text).toBe(200);
  downloadLinkResponseSchema.parse(link.body);
}

async function expectAuditWithoutValue(id: string, secret: string): Promise<void> {
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: id }, orderBy: { seq: 'asc' } }),
  );
  expect(audit.map((event) => event.action)).toEqual([
    'hr.employee.change.request',
    'hr.employee.change.decide',
  ]);
  expect(JSON.stringify(audit.map((event) => event.changes))).not.toContain(secret);
}

/** Solicitud de salario radicada antes de E5.2: sin valor ni soporte. */
async function legacyChange(staff: Staff): Promise<string> {
  const id = uuidv7();
  await scenario.inTenant((tx) =>
    tx.hrEmployeeChange.create({
      data: {
        id,
        tenantId: scenario.tenant.id,
        employeeId: staff.workerEmployeeId,
        field: 'salary',
        reason: 'v1.motivo-cifrado-ficticio',
      },
    }),
  );
  return id;
}

describe('cambio de nombre', () => {
  it('cifra el valor, lo muestra a Talento Humano y al aprobar actualiza Terceros', async () => {
    const staff = await staffFixture(scenario, 'cambio-nombre');
    const value = { field: 'name', first_name: 'Ana Ficticia', last_name: 'Prueba Nueva' };
    const id = await filed(staff, value);
    expect((await requestChange(staff, value)).status).toBe(409);
    expect((await storedChange(id)).newValue).toMatch(/^v1\./);
    expect((await storedChange(id)).newValue).not.toContain('Ficticia');
    await expectOpenForHr(staff, id, value);
    expect((await decide(staff, id, 'resolved')).status).toBe(204);
    expect(await partyOf(staff.workerEmployeeId)).toMatchObject({
      firstName: 'Ana Ficticia',
      lastName: 'Prueba Nueva',
    });
    const closed = await storedChange(id);
    expect(closed.newValue).toBeNull();
    expect(closed.appliedAt).not.toBeNull();
    expect((await hrList(staff))[0]).toMatchObject({ status: 'resolved', requested_value: null });
    await expectAuditWithoutValue(id, 'Ficticia');
  });

  it('al rechazar no cambia Terceros y borra el valor pedido', async () => {
    const staff = await staffFixture(scenario, 'rechazo-nombre');
    const before = await partyOf(staff.workerEmployeeId);
    const id = await filed(staff, { field: 'name', first_name: 'Otro', last_name: 'Nombre' });
    expect((await decide(staff, id, 'rejected')).status).toBe(204);
    expect(await partyOf(staff.workerEmployeeId)).toMatchObject({
      firstName: before.firstName,
      lastName: before.lastName,
    });
    expect(await storedChange(id)).toMatchObject({ newValue: null, appliedAt: null });
  });
});

describe('cambio de identificación', () => {
  it('exige su propio PDF y un tipo del catálogo', async () => {
    const staff = await staffFixture(scenario, 'cambio-documento-invalido');
    const value = { field: 'identification', id_type: 'CC', id_number: '900111222' };
    expect((await requestChange(staff, value, staff.hr)).status).toBe(422);
    expect((await requestChange(staff, { ...value, id_type: 'INVENTADO' })).status).toBe(422);
  });

  it('rechaza un documento de otro tercero y aplica uno libre con su soporte', async () => {
    const staff = await staffFixture(scenario, 'cambio-documento');
    const peer = await partyOf(staff.peerEmployeeId);
    const taken = { field: 'identification', id_type: 'CC', id_number: peer.idNumber };
    const clash = await filed(staff, taken);
    expect((await decide(staff, clash, 'resolved')).status).toBe(409);
    expect((await storedChange(clash)).status).toBe('requested');
    expect((await decide(staff, clash, 'rejected')).status).toBe(204);
    const number = `9${String(Date.now()).slice(-9)}`;
    const id = await filed(staff, { field: 'identification', id_type: 'CC', id_number: number });
    expect((await decide(staff, id, 'resolved')).status).toBe(204);
    expect((await partyOf(staff.workerEmployeeId)).idNumber).toBe(number);
    const row = await storedChange(id);
    const item = await scenario.inTenant((tx) =>
      tx.hrFileChecklistItem.findFirstOrThrow({
        where: { employeeId: staff.workerEmployeeId, item: 'id_document' },
      }),
    );
    expect(item).toMatchObject({ status: 'received', documentId: row.supportFileId });
  });
});

function approveAccount(person: Person, accountsPath: string, id: string) {
  return scenario.post(accountsPath + '/' + id + '/actions/approve', person.session, {});
}

async function existingPayrollAccount(staff: Staff) {
  const registrar = await scenario.person('registro-cuenta-anterior', ['ADMIN_FINANCIERO']);
  const reviewer = await scenario.person('revision-nomina', ['ADMIN_FINANCIERO']);
  const party = await partyOf(staff.workerEmployeeId);
  const accountsPath = '/v1/parties/' + party.id + '/bank-accounts';
  const registered = await scenario.post(accountsPath, registrar.session, {
    bank: 'DAVIVIENDA',
    account_type: 'savings',
    account_number: '00123456789',
  });
  expect(registered.status, registered.text).toBe(201);
  const { id } = createdResponseSchema.parse(registered.body);
  expect((await approveAccount(reviewer, accountsPath, id)).status).toBe(204);
  return { id, reviewer, accountsPath, partyId: party.id };
}

describe('cambio de cuenta de nómina', () => {
  it('muestra solo los cuatro últimos y deja la cuenta pendiente en Terceros', async () => {
    const staff = await staffFixture(scenario, 'cambio-cuenta');
    const value = {
      field: 'bank_account',
      bank: 'BANCOLOMBIA',
      account_type: 'savings',
      account_number: '00987654321',
    };
    const id = await filed(staff, value);
    const own = await scenario.get(path, staff.worker.session);
    expect(own.text).not.toContain('00987654321');
    expect(employeeChangeListSchema.parse(own.body).data[0]?.requested_value).toEqual({
      field: 'bank_account',
      bank: 'BANCOLOMBIA',
      account_type: 'savings',
      last4: '4321',
    });
    expect((await decide(staff, id, 'resolved')).status).toBe(204);
    const party = await partyOf(staff.workerEmployeeId);
    const accounts = await scenario.inTenant((tx) =>
      tx.bankAccount.findMany({ where: { partyId: party.id } }),
    );
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({
      status: 'pending',
      accountLast4: '4321',
      createdBy: staff.hr.id,
    });
    expect(accounts[0]?.accountNumberEncrypted).not.toContain('00987654321');
  });
});

it('mantiene la cuenta aprobada hasta que Finanzas verifica su reemplazo', async () => {
  const staff = await staffFixture(scenario, 'reemplazo-cuenta');
  const previous = await existingPayrollAccount(staff);
  const id = await filed(staff, {
    field: 'bank_account',
    bank: 'BANCOLOMBIA',
    account_type: 'savings',
    account_number: '00123450987',
  });
  expect((await decide(staff, id, 'resolved')).status).toBe(204);
  const accounts = () =>
    scenario.inTenant((tx) => tx.bankAccount.findMany({ where: { partyId: previous.partyId } }));
  const pending = await accounts();
  const replacement = pending.find((account) => account.replacesId === previous.id);
  expect(replacement).toMatchObject({ status: 'pending', createdBy: staff.hr.id });
  if (replacement === undefined) throw new Error('Falta la cuenta pendiente de nómina.');
  expect(pending.find((account) => account.id === previous.id)?.status).toBe('approved');

  const approved = await approveAccount(previous.reviewer, previous.accountsPath, replacement.id);
  expect(approved.status, approved.text).toBe(204);
  const after = await accounts();
  expect(after.find((account) => account.id === previous.id)?.status).toBe('replaced');
  expect(after.find((account) => account.id === replacement.id)).toMatchObject({
    status: 'approved',
    reviewedBy: previous.reviewer.id,
  });
});

describe('acceso y solicitudes anteriores', () => {
  it('limita la lectura a la persona y a Talento Humano de su empresa', async () => {
    const staff = await staffFixture(scenario, 'cambios-acceso');
    const id = await filed(staff, { field: 'name', first_name: 'Nombre', last_name: 'Ficticio' });
    expect((await scenario.get(path, staff.peer.session)).body).toEqual({ data: [] });
    expect((await scenario.get(hrPath(staff), staff.peer.session)).status).toBe(403);
    const support = `${hrPath(staff)}/${id}/support-link`;
    expect((await scenario.post(support, staff.peer.session, {})).status).toBe(403);
    const outsider = await scenario.person('rrhh-otra-empresa', ['TALENTO_HUMANO'], {
      tenantId: scenario.otherTenant.id,
    });
    expect((await scenario.get(hrPath(staff), outsider.session)).status).toBe(404);
    expect((await scenario.post(support, outsider.session, {})).status).toBe(404);
    expect((await decide({ ...staff, hr: outsider }, id, 'resolved')).status).toBe(404);
  });
});

it('ya no recibe cargo ni salario y responde sin cambios una solicitud abierta de antes', async () => {
  const staff = await staffFixture(scenario, 'cambio-antiguo');
  const legacy = { field: 'position', reason: 'Solicito revisar el cargo de mi ficha.' };
  expect((await scenario.post(path, staff.worker.session, legacy)).status).toBe(422);
  const id = await legacyChange(staff);
  const noSupport = await scenario.post(
    hrPath(staff) + '/' + id + '/support-link',
    staff.hr.session,
    {},
  );
  expect(noSupport.status).toBe(404);
  expect((await decide(staff, uuidv7(), 'resolved')).status).toBe(404);
  expect((await decide(staff, id, 'resolved', 2)).status).toBe(409);
  expect((await storedChange(id)).status).toBe('requested');
  const before = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: staff.workerEmployeeId } }),
  );
  expect((await decide(staff, id, 'resolved')).status).toBe(204);
  expect(await storedChange(id)).toMatchObject({ status: 'resolved', appliedAt: null });
  expect((await decide(staff, id, 'resolved')).status).toBe(409);
  const after = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: staff.workerEmployeeId } }),
  );
  expect(after.positionId).toBe(before.positionId);
});
