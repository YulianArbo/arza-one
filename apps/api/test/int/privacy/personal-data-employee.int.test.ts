import {
  createdResponseSchema,
  personalDataReportSchema,
  type PersonalDataReport,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { personalData, saveSection, socialSecurity } from '../hr/support/record-fixture.js';
import { staffFixture } from '../hr/support/people-fixture.js';
import type { Person } from '../iam/support/access-scenario.js';
import { RequestScenario, REQUESTS } from './support/request-scenario.js';

// Un colaborador pide sus datos (B42 y B52): la entrega trae lo que guarda su ficha, con el nombre
// de cada entidad y no su código. Datos ficticios.

const scenario = new RequestScenario('privacidad ficha del colaborador');

async function report(dpo: Person, partyId: string): Promise<PersonalDataReport> {
  const requestId = await scenario.verified(dpo, partyId);
  const path = `/v1/parties/${partyId}/personal-data/export`;
  const created = await scenario.post(path, dpo.session, { request_id: requestId });
  expect(created.status, created.text).toBe(201);
  const exportId = createdResponseSchema.parse(created.body).id;
  const data = await scenario.get(`${REQUESTS}/${requestId}/exports/${exportId}/data`, dpo.session);
  return personalDataReportSchema.parse(data.body);
}

/** Todas las pestañas de la ficha con un dato cada una. */
async function fillRecord(hr: Person, employeeId: string): Promise<void> {
  const { version } = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: employeeId } }),
  );
  const personal = personalData({
    neighborhood: 'Barrio Ficticio',
    marital_status: 'single',
    emergency_contact: { name: 'Contacto Ficticio', phone: '+57 300 000 0009' },
    beneficiaries: [
      {
        name: 'Familiar Ficticio',
        relationship: 'spouse',
        id_type: 'CC',
        id_number: '100200300',
        birth_date: '1990-01-01',
      },
    ],
  });
  const studies = [
    {
      id: uuidv7(),
      level: 'technical',
      title: 'Técnico ficticio',
      institution: 'Instituto ficticio',
      finished_on: '2015-12-01',
    },
  ];
  const changes = [
    [{ section: 'personal', data: personal }, version],
    [{ section: 'studies', data: studies }, 0],
    [{ section: 'social_security', data: socialSecurity('2024-01-10') }, 0],
  ] as const;
  for (const [change, current] of changes) {
    const saved = await saveSection(scenario, hr, employeeId, change, current);
    expect(saved.status, saved.text).toBe(204);
  }
}

it('la entrega trae la ficha completa del colaborador', async () => {
  const dpo = await scenario.officer();
  const partyId = await scenario.holder();
  const { hr, workerEmployeeId } = await staffFixture(scenario, 'titular');
  await scenario.inTenant((tx) =>
    tx.hrEmployee.update({ where: { id: workerEmployeeId }, data: { partyId } }),
  );
  await fillRecord(hr, workerEmployeeId);
  const section = (await report(dpo, partyId)).sections.find(({ key }) => key === 'hr');
  const fields = section?.records.flatMap((record) => record.fields) ?? [];
  const values = new Map(fields.map(({ label, value }) => [label, value]));
  expect(Object.fromEntries(values)).toMatchObject({
    Nacimiento: '1991-04-30',
    'Barrio o vereda': 'Barrio Ficticio',
    'Contacto de emergencia': 'Contacto Ficticio',
    Beneficiarios: 'Familiar Ficticio',
    Estudios: 'Técnico ficticio, Instituto ficticio',
    Experiencia: null,
    Referencias: null,
  });
  expect(values.get('Municipio de residencia')).toContain('Barranquilla');
  expect([...values.values()]).not.toContain('COLMENA');
  expect([...values.values()].some((value) => /colmena/iu.test(value ?? ''))).toBe(true);
});

it('la entrega trae las facturas del titular, también las que no se han emitido', async () => {
  const dpo = await scenario.officer();
  const partyId = await scenario.holder();
  const mark = uuidv7().slice(-8);
  const invoice = (data: object) => ({
    tenantId: scenario.tenant.id,
    partyId,
    milestoneId: uuidv7(),
    requestedAmount: '10.00',
    requestKey: uuidv7(),
    code: `FAC-${uuidv7().slice(-8)}`,
    ...data,
  });
  const issued = {
    status: 'issued',
    issueDate: new Date('2026-02-03T00:00:00.000Z'),
    dueDate: new Date('2026-03-05T00:00:00.000Z'),
    subtotal: '10.00',
    taxTotal: '1.90',
    withholdingTotal: '0.00',
    total: '11.90',
    fiscalFileId: uuidv7(),
    fiscalNumber: `FE-${mark}`,
  };
  await scenario.inTenant(async (tx) => {
    await tx.finInvoice.create({ data: invoice({ code: `FAC-${mark}` }) });
    await tx.finInvoice.create({ data: invoice(issued) });
  });
  const section = (await report(dpo, partyId)).sections.find(({ key }) => key === 'fin');
  const totals = section?.records.map(({ title, fields }) => [
    title,
    fields.find(({ label }) => label === 'Total')?.value,
  ]);
  expect(totals).toEqual([
    [`Factura FAC-${mark}`, null],
    [`Factura FE-${mark}`, '$ 11.90'],
  ]);
});
