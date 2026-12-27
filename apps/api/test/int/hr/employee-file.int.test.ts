import {
  employeeDetailResponseSchema,
  fileSupportListResponseSchema,
  myFileResponseSchema,
  type FileEntry,
} from '@arza/contracts';
import { expect, it } from 'vitest';

import { putVersioned } from '../fin/support/ledger-steps.js';
import type { Person } from '../iam/support/access-scenario.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';

// B51, E3: la historia laboral sigue RE-GTH-002. El colaborador sube su soporte y queda por
// revisar; un rechazo vuelve a pendiente con su motivo; reemplazar conserva la versión anterior; el
// colaborador no ve soportes ajenos; retirar exige su permiso y motivo. Datos ficticios.

const scenario = new AccessScenario('historia laboral RE-GTH-002');

const filePath = (staff: Staff) => `/v1/hr/employees/${staff.workerEmployeeId}/file`;

async function hrFile(staff: Staff, viewer: Person = staff.hr) {
  const response = await scenario.get(`/v1/hr/employees/${staff.workerEmployeeId}`, viewer.session);
  expect(response.status, response.text).toBe(200);
  return employeeDetailResponseSchema.parse(response.body);
}

async function entry(staff: Staff, item: string): Promise<FileEntry> {
  const found = (await hrFile(staff)).file?.find((candidate) => candidate.item === item);
  if (found === undefined) throw new Error(`Falta el ítem ${item}`);
  return found;
}

async function myFile(person: Person) {
  const response = await scenario.get('/v1/hr/me/file', person.session);
  expect(response.status, response.text).toBe(200);
  return myFileResponseSchema.parse(response.body).data;
}

async function submit(staff: Staff, item: string, person: Person = staff.worker) {
  const fileId = await availableFile(scenario, person);
  const version = (await myFile(person)).find((candidate) => candidate.item === item)?.version;
  return scenario
    .post(`/v1/hr/me/file/${item}/supports`, person.session, { file_id: fileId })
    .set('If-Match', `"${String(version ?? 1)}"`);
}

async function review(staff: Staff, item: string, body: object) {
  const { version } = await entry(staff, item);
  return scenario
    .post(`${filePath(staff)}/${item}/actions/review`, staff.hr.session, body)
    .set('If-Match', `"${String(version)}"`);
}

async function history(staff: Staff, item: string) {
  const response = await scenario.get(`${filePath(staff)}/${item}/supports`, staff.hr.session);
  expect(response.status, response.text).toBe(200);
  return fileSupportListResponseSchema.parse(response.body).data;
}

it('arma la lista de RE-GTH-002 con su resultado de verificación', async () => {
  const staff = await staffFixture(scenario, 'lista');
  const detail = await hrFile(staff);
  const numbered = detail.file?.filter(({ number }) => number !== null) ?? [];
  expect(numbered.map(({ number }) => number)).toEqual(
    Array.from({ length: 19 }, (_, index) => index + 1),
  );
  expect(detail.file?.slice(19).map(({ item, number }) => [item, number])).toEqual([
    ['data_authorization', null],
    ['severance_choice', null],
    ['sensitive_data_authorization', null],
  ]);
  expect(detail.file_result).toMatchObject({ total: 19, conforming: false, verified_by: null });
  // La Dirección ve la lista para autorizar retiros y firmar contratos (B51, decisión 25).
  const director = await scenario.person('lista-direccion', ['DIRECCION']);
  expect((await hrFile(staff, director)).file).toHaveLength(22);
  const worker = await hrFile(staff, staff.worker);
  expect(worker.file).toBeNull();
  // Calidad diligencia la verificación de RE-GTH-002 (decisión 13): ve la lista, no el salario.
  const quality = await scenario.person('lista-calidad', ['CALIDAD']);
  const seen = await hrFile(staff, quality);
  expect(seen.file).toHaveLength(22);
  expect(seen.contract?.salary).toBeNull();
});

it('el rechazo vuelve a pendiente con su motivo y el colaborador lo ve', async () => {
  const staff = await staffFixture(scenario, 'rechazo');
  const sent = await submit(staff, 'id_document');
  expect(sent.status, sent.text).toBe(204);
  expect(await entry(staff, 'id_document')).toMatchObject({ status: 'in_review' });
  expect((await review(staff, 'id_document', { decision: 'rejected' })).status).toBe(422);
  const reason = 'La copia de la cédula no se lee';
  const rejected = await review(staff, 'id_document', { decision: 'rejected', reason });
  expect(rejected.status, rejected.text).toBe(204);
  expect(await entry(staff, 'id_document')).toMatchObject({
    status: 'pending',
    has_support: false,
    rejection_reason: reason,
  });
  const mine = (await myFile(staff.worker)).find(({ item }) => item === 'id_document');
  expect(mine).toMatchObject({ status: 'pending', rejection_reason: reason, can_submit: true });
  expect((await submit(staff, 'id_document')).status).toBe(204);
  expect((await review(staff, 'id_document', { decision: 'received' })).status).toBe(204);
  expect(await entry(staff, 'id_document')).toMatchObject({
    status: 'received',
    rejection_reason: null,
  });
  const states = (await history(staff, 'id_document')).map(({ state }) => state);
  expect(states).toEqual(['received', 'rejected']);
  expect((await hrFile(staff)).file_result?.verified_by).toMatchObject({ id: staff.hr.id });
});

it('reemplazar conserva la versión anterior en el historial', async () => {
  const staff = await staffFixture(scenario, 'reemplazo');
  for (const note of ['Primera versión', 'Certificado actualizado']) {
    const fileId = await availableFile(scenario, staff.hr);
    const { version } = await entry(staff, 'health_affiliation');
    const attached = await scenario
      .post(`${filePath(staff)}/health_affiliation/supports`, staff.hr.session, {
        file_id: fileId,
        note,
      })
      .set('If-Match', `"${String(version)}"`);
    expect(attached.status, attached.text).toBe(204);
  }
  const versions = await history(staff, 'health_affiliation');
  expect(versions.map(({ state }) => state)).toEqual(['received', 'replaced']);
  expect(versions[0]).toMatchObject({ source: 'hr', uploaded_by: { id: staff.hr.id } });
  const older = versions[1]?.id ?? '';
  const opened = await scenario.post(
    `${filePath(staff)}/supports/${older}/download-link`,
    staff.hr.session,
  );
  expect(opened.status, opened.text).toBe(200);
  expect(await entry(staff, 'health_affiliation')).toMatchObject({
    status: 'received',
    note: 'Certificado actualizado',
  });
});

it('el colaborador no ve ni abre soportes ajenos', async () => {
  const staff = await staffFixture(scenario, 'ajenos');
  expect((await submit(staff, 'rut')).status).toBe(204);
  const own = await scenario.post('/v1/hr/me/file/rut/download-link', staff.worker.session);
  expect(own.status, own.text).toBe(200);
  const peerOwn = await scenario.post('/v1/hr/me/file/rut/download-link', staff.peer.session);
  expect(peerOwn.status).toBe(404);
  expect((await myFile(staff.peer)).find(({ item }) => item === 'rut')).toMatchObject({
    status: 'pending',
  });
  const hrRoute = `${filePath(staff)}/rut/supports`;
  expect((await scenario.get(hrRoute, staff.peer.session)).status).toBe(403);
  const outsider = await scenario.person('ajenos-otra-th', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await scenario.get(hrRoute, outsider.session)).body).toMatchObject({ data: [] });
  const foreignReview = await scenario
    .post(`${filePath(staff)}/rut/actions/review`, outsider.session, { decision: 'received' })
    .set('If-Match', '"2"');
  expect(foreignReview.status).toBe(404);
});

it('el colaborador pide su enlace de subida sin el permiso general de Archivos', async () => {
  const staff = await staffFixture(scenario, 'subida-propia');
  const upload = { file_name: 'rut.pdf', mime_type: 'application/pdf', size_bytes: 2048 };
  expect((await scenario.post('/v1/files', staff.worker.session, upload)).status).toBe(403);
  const own = await scenario.post('/v1/hr/me/file/uploads', staff.worker.session, upload);
  expect(own.status, own.text).toBe(201);
  const created = await scenario.inTenant((tx) =>
    tx.file.findUniqueOrThrow({ where: { id: (own.body as { id: string }).id } }),
  );
  expect(created).toMatchObject({ createdBy: staff.worker.id, scanStatus: 'pending_upload' });
  const withoutRecord = await scenario.person('subida-sin-ficha', ['COLABORADOR']);
  const refused = await scenario.post('/v1/hr/me/file/uploads', withoutRecord.session, upload);
  expect(refused.status).toBe(404);
});

it('retirar un soporte exige el permiso propio y un motivo', async () => {
  const staff = await staffFixture(scenario, 'retiro');
  const fileId = await availableFile(scenario, staff.hr);
  const attached = await scenario
    .post(`${filePath(staff)}/nda/supports`, staff.hr.session, { file_id: fileId })
    .set('If-Match', '"1"');
  expect(attached.status, attached.text).toBe(204);
  const withdraw = (person: Person, reason: string) =>
    scenario
      .post(`${filePath(staff)}/nda/actions/withdraw`, person.session, { reason })
      .set('If-Match', '"2"');
  expect((await withdraw(staff.worker, 'Soporte de otra persona')).status).toBe(403);
  expect((await withdraw(staff.hr, 'Corto')).status).toBe(422);
  const done = await withdraw(staff.hr, 'Se adjuntó el acuerdo de otra persona');
  expect(done.status, done.text).toBe(204);
  expect(await entry(staff, 'nda')).toMatchObject({ status: 'pending', has_support: false });
  expect((await history(staff, 'nda'))[0]).toMatchObject({
    state: 'withdrawn',
    reason: 'Se adjuntó el acuerdo de otra persona',
  });
  const actions = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({
      where: { entityId: staff.workerEmployeeId, action: { startsWith: 'hr.file.' } },
      select: { action: true },
    }),
  );
  expect(actions.map(({ action }) => action)).toEqual(
    expect.arrayContaining(['hr.file.attach', 'hr.file.withdraw']),
  );
});

it('la lista cambia según el cargo y la forma de vinculación', async () => {
  const staff = await staffFixture(scenario, 'cargo');
  const positionId = await scenario.inTenant(async (tx) => {
    const row = await tx.hrEmployee.update({
      where: { id: staff.workerEmployeeId },
      data: { origin: 'existing' },
    });
    return row.positionId;
  });
  const requirements = {
    not_applicable: [{ item: 'rut', justification: 'El cargo no exige RUT' }],
    additional: ['TARJETA_PROFESIONAL'],
  };
  const path = `/v1/hr/positions/${positionId}/file-requirements`;
  const denied = await putVersioned(scenario, path, staff.worker, requirements, 1);
  expect(denied.status).toBe(403);
  const saved = await putVersioned(scenario, path, staff.hr, requirements, 1);
  expect(saved.status, saved.text).toBe(200);
  const file = (await hrFile(staff)).file ?? [];
  const byItem = (item: string) => file.find((candidate) => candidate.item === item);
  expect(byItem('rut')).toMatchObject({ status: 'not_applicable', default_source: 'position' });
  expect(byItem('personnel_requisition')).toMatchObject({
    status: 'not_applicable',
    default_source: 'origin',
  });
  expect(byItem('TARJETA_PROFESIONAL')).toMatchObject({ section: 'position', status: 'pending' });
  expect((await hrFile(staff)).file_result?.total).toBe(20);
  const unknown = { not_applicable: [], additional: ['NO_EXISTE'] };
  expect((await putVersioned(scenario, path, staff.hr, unknown, 1)).status).toBe(422);
});
