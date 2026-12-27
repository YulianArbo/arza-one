import {
  employeeAccessLogSchema,
  employeeSearchResponseSchema,
  recordResponseSchema,
  type RecordSection,
  type RecordSectionResponse,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { excelOf } from '../support/excel-steps.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';
import { personalData, saveSection, socialSecurity } from './support/record-fixture.js';

// Ficha del colaborador (B52): datos que no se admiten, soportes de cada pestaña, verificaciones que
// se conservan y registro de consultas por páginas. Datos ficticios.

const scenario = new AccessScenario('ficha: casos límite');
const today = bogotaToday(scenario.clock.now());
const tomorrow = addDays(today, 1);
const base = (id: string) => `/v1/hr/employees/${id}`;

function saver({ hr, workerEmployeeId }: Staff, section: RecordSection) {
  return (data: object, version = 0) =>
    saveSection(scenario, hr, workerEmployeeId, { section, data }, version);
}

async function read(staff: Staff, section: RecordSection): Promise<RecordSectionResponse> {
  const path = `${base(staff.workerEmployeeId)}/record/${section}`;
  const response = await scenario.get(path, staff.hr.session);
  expect(response.status, response.text).toBe(200);
  return recordResponseSchema.parse(response.body).record;
}

function supportLink(person: Person, employeeId: string, section: RecordSection, item: string) {
  const path = `${base(employeeId)}/record/${section}/${item}/download-link`;
  return scenario.post(path, person.session);
}

const study = (overrides: object = {}) => ({
  id: uuidv7(),
  level: 'technical',
  title: 'Técnico ficticio',
  institution: 'Instituto ficticio',
  finished_on: '2015-12-01',
  ...overrides,
});

it('no admite fechas futuras ni un documento de beneficiario que no está en la lista', async () => {
  const staff = await staffFixture(scenario, 'fechas');
  const save = saver(staff, 'personal');
  const { version } = await read(staff, 'personal');
  const relative = {
    name: 'Familiar Ficticio',
    relationship: 'spouse',
    id_type: 'CC',
    id_number: '100200300',
    birth_date: '1990-01-01',
  };
  const wrong = [
    { birth_date: tomorrow, id_issued_on: tomorrow },
    { id_issued_on: tomorrow },
    { beneficiaries: [{ ...relative, birth_date: tomorrow }] },
    { beneficiaries: [{ ...relative, id_type: 'XX' }] },
  ];
  for (const data of wrong) {
    expect((await save(personalData(data), version)).status, JSON.stringify(data)).toBe(422);
  }
  expect((await save(personalData({ beneficiaries: [relative] }), version)).status).toBe(204);
});

it('un estudio sin cambios conserva su verificación y se puede devolver a revisión', async () => {
  const staff = await staffFixture(scenario, 'verificados');
  const save = saver(staff, 'studies');
  const file = await availableFile(scenario, staff.hr);
  const row = study({ support_file_id: file });
  expect((await save([row, row])).status).toBe(422);
  expect((await save([row])).status).toBe(204);
  const verify = (id: string, version: number, verified: boolean) =>
    scenario
      .post(
        `${base(staff.workerEmployeeId)}/record/studies/${id}/actions/verify`,
        staff.hr.session,
        { verified },
      )
      .set('If-Match', `"${String(version)}"`);
  expect((await verify(uuidv7(), 1, true)).status).toBe(404);
  expect((await verify(row.id, 1, true)).status).toBe(204);
  expect((await save([row, study({ title: 'Otro estudio' })], 2)).status).toBe(204);
  expect(await read(staff, 'studies')).toMatchObject({
    data: [{ verification: 'verified' }, { verification: 'missing_support' }],
  });
  expect((await verify(row.id, 3, false)).status).toBe(204);
  expect(await read(staff, 'studies')).toMatchObject({
    data: [{ verification: 'in_review', verified_by: null }, {}],
  });
});

it('entrega el soporte de cada pestaña y niega lo que no existe o no se puede ver', async () => {
  const staff = await staffFixture(scenario, 'soportes');
  const { hr, worker, workerEmployeeId: id } = staff;
  const row = study({ support_file_id: await availableFile(scenario, hr) });
  expect((await saver(staff, 'studies')([row])).status).toBe(204);
  const covered = socialSecurity(addDays(today, -1), {
    support_file_id: await availableFile(scenario, hr),
  });
  expect((await saver(staff, 'social_security')(covered)).status).toBe(204);
  expect((await supportLink(hr, id, 'studies', row.id)).status).toBe(200);
  expect((await supportLink(hr, id, 'social_security', 'risk')).status).toBe(200);
  const missing: readonly (readonly [RecordSection, string])[] = [
    ['studies', uuidv7()],
    ['experience', uuidv7()],
    ['social_security', 'health'],
    ['social_security', 'otra'],
    ['personal', uuidv7()],
  ];
  for (const [section, item] of missing) {
    expect((await supportLink(hr, id, section, item)).status, `${section} ${item}`).toBe(404);
  }
  expect((await supportLink(hr, uuidv7(), 'studies', row.id)).status).toBe(404);
  expect((await supportLink(worker, id, 'studies', row.id)).status).toBe(403);
});

it('una referencia sin cambios conserva a quien la verificó', async () => {
  const staff = await staffFixture(scenario, 'verificador');
  const other = await scenario.person('verificador-dos', ['TALENTO_HUMANO']);
  const reference = {
    id: uuidv7(),
    name: 'Luz Ficticia',
    type: 'work',
    relationship: 'Jefa anterior',
    phone: '+57 300 000 0001',
    checked_on: null as string | null,
    result: null as string | null,
  };
  const checked = { ...reference, checked_on: today, result: 'confirmed' };
  const save = (person: Person, references: object[], version: number) => {
    const change = { section: 'references', data: { references, background: [] } } as const;
    return saveSection(scenario, person, staff.workerEmployeeId, change, version);
  };
  expect((await save(staff.hr, [{ ...checked, checked_on: tomorrow }], 0)).status).toBe(422);
  expect((await save(staff.hr, [reference], 0)).status).toBe(204);
  expect(await read(staff, 'references')).toMatchObject({
    data: { references: [{ checked_by: null }] },
  });
  expect((await save(staff.hr, [checked], 1)).status).toBe(204);
  const second = { ...checked, id: uuidv7(), name: 'Otra Ficticia' };
  expect((await save(other, [checked, second], 2)).status).toBe(204);
  expect(await read(staff, 'references')).toMatchObject({
    data: {
      references: [{ checked_by: { id: staff.hr.id } }, { checked_by: { id: other.id } }],
    },
  });
});

it('la afiliación no es anterior al nacimiento y una ARL que no aplica se justifica', async () => {
  const staff = await staffFixture(scenario, 'afiliacion');
  const { version } = await read(staff, 'personal');
  expect((await saver(staff, 'personal')(personalData(), version)).status).toBe(204);
  const save = saver(staff, 'social_security');
  expect(await read(staff, 'social_security')).toMatchObject({
    data: null,
    risk_problem: expect.stringContaining('Registre la afiliación') as unknown,
  });
  expect((await save(socialSecurity('1980-01-01'))).status).toBe(422);
  const plan = { type: 'policy', entity: 'NO_EXISTE', other_entity: null, number: null };
  const exempt = {
    ...socialSecurity(today),
    risk: { status: 'not_applicable', justification: 'Contratista independiente ficticio' },
  };
  expect((await save({ ...exempt, voluntary_plan: plan })).status).toBe(422);
  const written = { ...plan, entity: null, other_entity: 'Aseguradora ficticia' };
  expect((await save({ ...exempt, voluntary_plan: written })).status).toBe(204);
  expect(await read(staff, 'social_security')).toMatchObject({
    risk_problem: null,
    data: { risk: { coverage_starts_on: null }, voluntary_plan: written },
  });
  expect((await save(exempt, 1)).status).toBe(204);
});

it('el registro de consultas se lee por páginas, de la más reciente a la más antigua', async () => {
  const staff = await staffFixture(scenario, 'paginas');
  for (let count = 0; count < 31; count += 1) await read(staff, 'studies');
  const path = `${base(staff.workerEmployeeId)}/access-log`;
  const page = async (query = '') => {
    const response = await scenario.get(`${path}${query}`, staff.hr.session);
    expect(response.status, response.text).toBe(200);
    return employeeAccessLogSchema.parse(response.body);
  };
  const first = await page();
  expect(first.data).toHaveLength(30);
  const second = await page(`?cursor=${encodeURIComponent(first.next_cursor ?? '')}`);
  const seen = new Set(first.data.map(({ id }) => id));
  expect(second.data.length).toBeGreaterThan(0);
  expect(second.data.some(({ id }) => seen.has(id))).toBe(false);
  expect(second.next_cursor).toBeNull();
});

it('la búsqueda y el reporte de personal muestran la sede de quien la tiene', async () => {
  const staff = await staffFixture(scenario, 'sede');
  const name = `Sede ficticia ${uuidv7().slice(-6)}`;
  const document = await scenario.inTenant(async (tx) => {
    const site = await tx.site.create({
      data: { tenantId: scenario.tenant.id, name, city: 'Barranquilla', address: 'Calle 1' },
    });
    const { partyId } = await tx.hrEmployee.update({
      where: { id: staff.workerEmployeeId },
      data: { siteId: site.id },
    });
    return (await tx.party.findUniqueOrThrow({ where: { id: partyId } })).idNumber;
  });
  const query = { query: document, active_only: true };
  const found = await scenario.post('/v1/hr/employees/actions/search', staff.hr.session, query);
  expect(employeeSearchResponseSchema.parse(found.body).data).toMatchObject([{ site: name }]);
  const { text } = await excelOf(scenario.post('/v1/reports/staff/export', staff.hr.session, {}));
  expect(text).toContain(name);
  expect(text).toContain('Todas las sedes');
});

it('sin sus datos en Terceros, la ficha y los reportes salen sin nombre y no fallan', async () => {
  const staff = await staffFixture(scenario, 'sin-tercero');
  await scenario.inTenant((tx) =>
    tx.hrEmployee.update({
      where: { id: staff.workerEmployeeId },
      data: { partyId: uuidv7(), positionId: uuidv7() },
    }),
  );
  expect(await read(staff, 'personal')).toMatchObject({
    identity: { id_type: null, id_number: null, first_name: null, last_name: null },
    place: null,
    minors_hidden: false,
  });
  const people = await excelOf(scenario.post('/v1/reports/staff/export', staff.hr.session, {}));
  expect(people.text).toContain('Colaborador|');
  const contracts = await excelOf(
    scenario.post('/v1/reports/labor-contracts/export', staff.hr.session, {}),
  );
  expect(contracts.text).toContain('Contrato');
});
