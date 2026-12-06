import {
  employeeDetailResponseSchema,
  linkableAccountListResponseSchema,
  registerEmployeeResponseSchema,
  userDetailResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { availableFile, staffFixture } from './support/people-fixture.js';
import {
  assignPosition,
  newPosition as positionIn,
  positionHistory,
  registerEmployee,
  registrationBody as bodyFor,
} from './support/position-fixture.js';

// B51, E1: ficha del personal que ya trabajaba al llegar la plataforma. No pasa por selección ni
// por la firma electrónica; la cuenta se vincula o se invita. Datos ficticios.

const scenario = new AccessScenario('registro de colaboradores actuales');

function newPosition(name: string): Promise<string> {
  return positionIn(scenario, name);
}

function register(person: Person, body: object, key?: string) {
  return registerEmployee(scenario, person, body, key);
}

function invite(): object {
  return { mode: 'invite', work_email: `${uuidv7()}@arza.test` };
}

function accounts(person: Person) {
  return scenario.get('/v1/hr/linkable-accounts', person.session);
}

async function hrPerson(label: string): Promise<Person> {
  await staffFixture(scenario, `${label}-base`);
  return scenario.person(`${label}-th`, ['TALENTO_HUMANO', 'COLABORADOR']);
}

/** La ficha, el contrato registrado con su PDF y el expediente quedan como se espera. */
async function expectRegisteredRecord(hr: Person, id: string, fileId: string): Promise<void> {
  const detail = employeeDetailResponseSchema.parse(
    (await scenario.get(`/v1/hr/employees/${id}`, hr.session)).body,
  );
  expect(detail.employee).toMatchObject({ status: 'active', origin: 'existing' });
  expect(detail.contract).toMatchObject({
    status: 'registered',
    sign_by: null,
    document_available: true,
  });
  expect(detail.file?.find(({ item }) => item === 'signed_contract')).toMatchObject({
    status: 'received',
    has_support: true,
  });
  // El PDF del contrato queda como primera versión del ítem 13 (B51, E3); quien ya trabajaba no
  // pasó por selección: los ítems 5 y 6 no aplican (decisión 14).
  const supports = await scenario.get(
    `/v1/hr/employees/${id}/file/signed_contract/supports`,
    hr.session,
  );
  expect(supports.body).toMatchObject({ data: [{ source: 'system', state: 'received' }] });
  const support = await scenario.inTenant((tx) =>
    tx.hrFileSupport.findFirstOrThrow({ where: { employeeId: id, item: 'signed_contract' } }),
  );
  expect(support.fileId).toBe(fileId);
  expect(detail.file?.find(({ item }) => item === 'selection_report')).toMatchObject({
    status: 'not_applicable',
    default_source: 'origin',
  });
  const link = await scenario.post(`/v1/hr/employees/${id}/contract/download-link`, hr.session);
  expect(link.status, link.text).toBe(200);
}

/** La cuenta queda con el cargo de la ficha y la auditoría no lleva el salario. */
async function expectStoredRegistration(
  result: { readonly id: string; readonly user_id: string },
  positionId: string,
): Promise<void> {
  const stored = await scenario.inTenant(async (tx) => ({
    account: await tx.user.findUniqueOrThrow({ where: { id: result.user_id } }),
    assignments: await tx.hrPositionAssignment.findMany({ where: { employeeId: result.id } }),
    audit: await tx.auditEvent.findMany({
      where: {
        entityId: result.id,
        action: { in: ['hr.employee.register', 'hr.position.assign'] },
      },
    }),
  }));
  expect(stored.account).toMatchObject({ status: 'invited', positionId, positionManaged: true });
  expect(stored.assignments).toHaveLength(1);
  expect(stored.assignments[0]).toMatchObject({ kind: 'primary', endsOn: null, positionId });
  expect(stored.audit.map(({ action }) => action).sort()).toEqual([
    'hr.employee.register',
    'hr.position.assign',
  ]);
  expect(JSON.stringify(stored.audit.map(({ changes }) => changes))).not.toContain('3200000');
}

it('Talento Humano registra la ficha con invitación, contrato registrado y cargo principal', async () => {
  const hr = await hrPerson('registro');
  const positionId = await newPosition('Auxiliar administrativo');
  const contractFileId = await availableFile(scenario, hr);
  const key = crypto.randomUUID();
  const body = await bodyFor(scenario, positionId, invite(), contractFileId);
  const created = await register(hr, body, key);
  expect(created.status, created.text).toBe(201);
  const result = registerEmployeeResponseSchema.parse(created.body);
  expect(result.invited).toBe(true);
  const replay = await register(hr, body, key);
  expect(replay.status, replay.text).toBe(201);
  expect(registerEmployeeResponseSchema.parse(replay.body).id).toBe(result.id);
  await expectRegisteredRecord(hr, result.id, contractFileId);
  await expectStoredRegistration(result, positionId);
});

it('vincula una cuenta existente; desde entonces Usuarios no cambia su cargo', async () => {
  const hr = await hrPerson('vincular');
  const admin = await scenario.person('vincular-admin', ['ADMIN_PLATAFORMA']);
  const member = await scenario.person('vincular-cuenta', ['COMERCIAL']);
  const before = linkableAccountListResponseSchema.parse((await accounts(hr)).body);
  expect(before.data.map(({ id }) => id)).toContain(member.id);
  const positionId = await newPosition('Ejecutivo comercial');
  const link = { mode: 'link', user_id: member.id };
  const created = await register(hr, await bodyFor(scenario, positionId, link));
  expect(created.status, created.text).toBe(201);
  expect(registerEmployeeResponseSchema.parse(created.body)).toMatchObject({
    user_id: member.id,
    invited: false,
  });
  const after = linkableAccountListResponseSchema.parse((await accounts(hr)).body);
  expect(after.data.map(({ id }) => id)).not.toContain(member.id);

  const shown = userDetailResponseSchema.parse(
    (await scenario.get(`/v1/users/${member.id}`, admin.session)).body,
  );
  expect(shown).toMatchObject({ position_managed: true, position: { id: positionId } });
  const other = await newPosition('Otro cargo');
  const path = `/v1/users/${member.id}`;
  const changed = await scenario.patch(path, admin.session, { position_id: other }, shown.version);
  expect(changed.status).toBe(409);
  const twice = await register(hr, await bodyFor(scenario, positionId, link));
  expect(twice.status).toBe(409);
});

it('valida el cargo, la banda, la fecha y el PDF', async () => {
  const hr = await hrPerson('validar');
  const positionId = await newPosition('Analista contable');
  const base = await bodyFor(scenario, positionId, invite());
  const future = addDays(bogotaToday(scenario.clock.now()), 5);
  expect((await register(hr, { ...base, hire_date: future })).status).toBe(422);
  expect((await register(hr, { ...base, salary_band: 'BANDA_9' })).status).toBe(422);
  expect((await register(hr, { ...base, position_id: uuidv7() })).status).toBe(422);
  expect((await register(hr, { ...base, contract_file_id: uuidv7() })).status).toBe(422);
});

it('sin el permiso no registra ni consulta cuentas; otra empresa no ve nada', async () => {
  const staff = await staffFixture(scenario, 'negado');
  const positionId = await newPosition('Cargo negado');
  const body = await bodyFor(scenario, positionId, invite());
  expect((await register(staff.worker, body)).status).toBe(403);
  expect((await accounts(staff.worker)).status).toBe(403);
  expect((await scenario.get('/v1/hr/position-reviews', staff.worker.session)).status).toBe(403);
  const assignBody = {
    position_id: positionId,
    kind: 'additional',
    starts_on: bogotaToday(scenario.clock.now()),
    reason: 'Apoyo temporal',
  };
  const assign = (person: Person, id: string) => assignPosition(scenario, person, id, assignBody);
  const history = (person: Person, id: string) => positionHistory(scenario, person, id);
  expect((await assign(staff.worker, staff.peerEmployeeId)).status).toBe(403);
  expect((await history(staff.worker, staff.peerEmployeeId)).status).toBe(404);
  expect((await history(staff.worker, staff.workerEmployeeId)).status).toBe(200);

  const stranger = await scenario.person('negado-ajeno', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await history(stranger, staff.workerEmployeeId)).status).toBe(404);
  expect((await assign(stranger, staff.workerEmployeeId)).status).toBe(404);
  const foreign = linkableAccountListResponseSchema.parse((await accounts(stranger)).body);
  expect(foreign.data.map(({ id }) => id)).not.toContain(staff.worker.id);
});
