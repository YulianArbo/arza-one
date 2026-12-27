import {
  employeeAccessLogSchema,
  employeeDetailResponseSchema,
  employeeListResponseSchema,
  employeeSearchResponseSchema,
  recordResponseSchema,
  type RecordSection,
  type RecordSectionResponse,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { pendingEmployee } from './support/employee-fixture.js';
import { availableFile, staffFixture } from './support/people-fixture.js';
import { personalData, saveSection, socialSecurity } from './support/record-fixture.js';

// Ficha del colaborador (B52): permisos por pestaña, aislamiento entre empresas, consultas en la
// auditoría, versiones, menores de edad y ARL.

const scenario = new AccessScenario('ficha del colaborador');
const SECTIONS = ['personal', 'studies', 'experience', 'references', 'social_security'] as const;
const base = (id: string) => `/v1/hr/employees/${id}`;

async function section(
  person: Person,
  id: string,
  name: RecordSection,
): Promise<RecordSectionResponse> {
  const response = await scenario.get(`${base(id)}/record/${name}`, person.session);
  expect(response.status, response.text).toBe(200);
  return recordResponseSchema.parse(response.body).record;
}

const search = (person: Person, query: string) =>
  scenario.post('/v1/hr/employees/actions/search', person.session, { query });

it('encuentra por documento completo o por nombre y apellido, con lo mínimo', async () => {
  const { hr, workerEmployeeId, worker } = await staffFixture(scenario, 'busca');
  const party = await scenario.inTenant(async (tx) => {
    const { partyId } = await tx.hrEmployee.findUniqueOrThrow({
      where: { id: workerEmployeeId },
    });
    const data = { firstName: 'María José', lastName: 'Peña Ficticia' };
    return tx.party.update({ where: { id: partyId }, data });
  });
  const document = party.idNumber ?? '';
  for (const query of [document, 'maria PEÑA', 'Maria Jose Pena']) {
    const found = await search(hr, query);
    expect(found.status, found.text).toBe(200);
    const { data } = employeeSearchResponseSchema.parse(found.body);
    expect(data.map(({ id }) => id)).toEqual([workerEmployeeId]);
    expect(data[0]?.document_last4).toBe(document.slice(-4));
    expect(found.text).not.toContain(document);
  }
  expect((await search(hr, 'Maria')).status).toBe(422);
  expect((await search(hr, 'Nadie Conocido')).body).toEqual({ data: [] });
  expect((await search(worker, document)).status).toBe(403);
  const outsider = await scenario.person('otra-busca', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await search(outsider, document)).body).toEqual({ data: [] });
});

it('limita las búsquedas por minuto', async () => {
  const hr = await scenario.person('busca-mucho', ['TALENTO_HUMANO']);
  const statuses = [];
  for (let count = 0; count < 21; count += 1) {
    statuses.push((await search(hr, 'Nadie Conocido')).status);
  }
  expect(statuses.slice(0, 20)).toEqual(Array.from({ length: 20 }, () => 200));
  expect(statuses[20]).toBe(429);
});

it('solo la Dirección ve la planta completa', async () => {
  const { hr, worker, workerEmployeeId } = await staffFixture(scenario, 'planta');
  const pending = await pendingEmployee(scenario, { contract: false });
  const director = await scenario.person('planta-direccion', ['DIRECCION']);
  const list = async (person: Person) => {
    const response = await scenario.get('/v1/hr/employees', person.session);
    return employeeListResponseSchema.parse(response.body).data;
  };
  expect((await list(director)).map(({ id }) => id)).toEqual(
    expect.arrayContaining([workerEmployeeId, pending.id]),
  );
  const inProgress = await list(hr);
  expect(inProgress.map(({ id }) => id)).toContain(pending.id);
  expect(inProgress.every(({ status }) => status === 'pending')).toBe(true);
  expect((await list(worker)).map(({ id }) => id)).toEqual([workerEmployeeId]);
});

it('cada pestaña niega el acceso sin permiso y a otra empresa', async () => {
  const { worker, workerEmployeeId, hr } = await staffFixture(scenario, 'permisos-ficha');
  const outsider = await scenario.person('ficha-ajena', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  for (const name of SECTIONS) {
    const path = `${base(workerEmployeeId)}/record/${name}`;
    expect((await scenario.get(path, worker.session)).status, name).toBe(403);
    expect((await scenario.get(path, outsider.session)).status, name).toBe(404);
  }
  const log = `${base(workerEmployeeId)}/access-log`;
  expect((await scenario.get(log, worker.session)).status).toBe(403);
  expect((await scenario.get(log, outsider.session)).status).toBe(404);
  const change = { section: 'studies', data: [] } as const;
  expect((await saveSection(scenario, worker, workerEmployeeId, change)).status).toBe(403);
  expect((await saveSection(scenario, outsider, workerEmployeeId, change)).status).toBe(404);
  expect((await saveSection(scenario, hr, workerEmployeeId, change)).status).toBe(204);
});

it('guarda los datos personales cifrados, por versión y sin copiar valores a la auditoría', async () => {
  const { hr, workerEmployeeId } = await staffFixture(scenario, 'personales');
  const { version } = await section(hr, workerEmployeeId, 'personal');
  const save = (data: object, at = version) =>
    saveSection(scenario, hr, workerEmployeeId, { section: 'personal', data }, at);
  const minor = await save(personalData({ birth_date: '2015-01-01', id_issued_on: '2022-01-01' }));
  expect(minor.status).toBe(422);
  expect(minor.text).toContain('inspector del trabajo');
  expect((await save(personalData({ municipality_code: '99999' }))).status).toBe(422);
  const child = {
    name: 'Hija Ficticia',
    relationship: 'child',
    id_type: 'CC',
    id_number: '100200300',
    birth_date: '2020-02-02',
  };
  const saved = await save(personalData({ beneficiaries: [child] }));
  expect(saved.status, saved.text).toBe(204);
  expect((await save(personalData())).status).toBe(409);
  expect(await section(hr, workerEmployeeId, 'personal')).toMatchObject({
    place: expect.stringContaining('Barranquilla') as unknown,
    minors_hidden: false,
    data: { birth_date: '1991-04-30', beneficiaries: [child] },
  });
  const { row, event } = await scenario.inTenant(async (tx) => ({
    row: await tx.hrEmployee.findUniqueOrThrow({ where: { id: workerEmployeeId } }),
    event: await tx.auditEvent.findFirstOrThrow({
      where: { entityId: workerEmployeeId, action: 'hr.employee.record.update' },
    }),
  }));
  expect(row.personalDetails).toMatch(/^v1\./u);
  expect(JSON.stringify(event.changes)).not.toContain('1991');
  expect(event.changes).toMatchObject({ section: 'personal' });
});

it('verifica un estudio contra su soporte y lo devuelve a revisión si cambia', async () => {
  const { hr, workerEmployeeId } = await staffFixture(scenario, 'estudios');
  const study = {
    id: uuidv7(),
    level: 'course',
    title: 'Curso ficticio',
    institution: 'Instituto ficticio',
    finished_on: '2020-01-01',
    hours: 40,
    support_file_id: null as string | null,
  };
  const save = (data: object[], version: number) =>
    saveSection(scenario, hr, workerEmployeeId, { section: 'studies', data }, version);
  const verify = (version: number) =>
    scenario
      .post(`${base(workerEmployeeId)}/record/studies/${study.id}/actions/verify`, hr.session, {
        verified: true,
      })
      .set('If-Match', `"${String(version)}"`);
  expect((await save([study], 0)).status).toBe(204);
  expect((await verify(1)).status).toBe(422);
  const strange = { ...study, support_file_id: uuidv7() };
  expect((await save([strange], 1)).status).toBe(422);
  study.support_file_id = await availableFile(scenario, hr);
  expect((await save([study], 1)).status).toBe(204);
  expect((await verify(1)).status).toBe(409);
  const verified = await verify(2);
  expect(verified.status, verified.text).toBe(204);
  expect(await section(hr, workerEmployeeId, 'studies')).toMatchObject({
    version: 3,
    data: [{ verification: 'verified', verified_by: { id: hr.id } }],
  });
  expect((await save([{ ...study, title: 'Otro curso' }], 3)).status).toBe(204);
  expect(await section(hr, workerEmployeeId, 'studies')).toMatchObject({
    data: [{ verification: 'in_review', verified_by: null }],
  });
});

it('suma la experiencia sin repetir periodos y guarda quién verificó una referencia', async () => {
  const { hr, workerEmployeeId } = await staffFixture(scenario, 'referencias');
  const job = (starts_on: string, ends_on: string) => ({
    id: uuidv7(),
    company: 'Empresa ficticia',
    position: 'Auxiliar',
    starts_on,
    ends_on,
  });
  const jobs = [job('2018-01-01', '2018-12-31'), job('2018-07-01', '2019-06-30')];
  const save = (name: RecordSection, data: object) =>
    saveSection(scenario, hr, workerEmployeeId, { section: name, data });
  expect((await save('experience', jobs)).status).toBe(204);
  expect(await section(hr, workerEmployeeId, 'experience')).toMatchObject({ total_months: 18 });
  const check = { id: uuidv7(), source: 'police', checked_on: '2026-01-10', result: 'clear' };
  const saved = await save('references', { references: [], background: [check] });
  expect(saved.status, saved.text).toBe(204);
  expect(await section(hr, workerEmployeeId, 'references')).toMatchObject({
    data: { background: [{ result: 'clear', checked_by: { id: hr.id } }] },
  });
});

it('calcula la cobertura de la ARL y rechaza entidades y fechas que no corresponden', async () => {
  const { hr } = await staffFixture(scenario, 'arl');
  const { id } = await pendingEmployee(scenario, { contract: false });
  const today = bogotaToday(scenario.clock.now());
  const save = (data: object, version = 0) =>
    saveSection(scenario, hr, id, { section: 'social_security', data }, version);
  expect((await save(socialSecurity(today, { entity: 'NO_EXISTE' }))).status).toBe(422);
  expect((await save(socialSecurity(addDays(today, 31)))).status).toBe(422);
  expect((await save(socialSecurity(today))).status).toBe(204);
  expect(await section(hr, id, 'social_security')).toMatchObject({
    risk_problem: expect.stringContaining('un día antes') as unknown,
    data: { risk: { coverage_starts_on: addDays(today, 1) } },
  });
  const justified = socialSecurity(today, { late_justification: 'Ingreso aplazado un día.' });
  expect((await save(justified, 1)).status).toBe(204);
  expect(await section(hr, id, 'social_security')).toMatchObject({ risk_problem: null });
});

it('cada consulta de la ficha queda en el registro, y la propia no', async () => {
  const { hr, worker, workerEmployeeId } = await staffFixture(scenario, 'consultas');
  await section(hr, workerEmployeeId, 'references');
  const detail = await scenario.get(`${base(workerEmployeeId)}?view=contract`, hr.session);
  expect(employeeDetailResponseSchema.parse(detail.body)).toMatchObject({
    area: 'Operación',
    document: expect.stringMatching(/^CC /u) as unknown,
  });
  expect((await scenario.get(base(workerEmployeeId), worker.session)).status).toBe(200);
  const log = await scenario.get(`${base(workerEmployeeId)}/access-log`, hr.session);
  const { data } = employeeAccessLogSchema.parse(log.body);
  expect(data.map(({ section: name }) => name)).toEqual(['Contrato y otrosíes', 'Referencias']);
});
