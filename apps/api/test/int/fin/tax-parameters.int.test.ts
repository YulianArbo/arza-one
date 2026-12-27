import {
  taxParameterHistoryResponseSchema,
  taxParameterListResponseSchema,
  type TaxParameterSummary,
  type TaxParameterVersion,
} from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { fromCalendarDate } from '../../../src/modules/core/index.js';
import { remindTaxParameters } from '../../../src/modules/fin/index.js';
import { QuoteScenario } from '../crm/support/quote-scenario.js';
import type { Person } from '../iam/support/access-scenario.js';
import { auditActions, errorCode } from '../iam/support/iam-fixtures.js';

// Parámetros tributarios y laborales (B52, etapa 5): una persona carga, otra autoriza; los valores
// iniciales no rigen solos y lo laboral no llega a las cotizaciones.

const scenario = new QuoteScenario('parametros laborales');
const PATH = '/v1/finance/tax-parameters';

async function summary(person: Person, key: string): Promise<TaxParameterSummary> {
  const response = await scenario.get(PATH, person.session);
  const { data } = taxParameterListResponseSchema.parse(response.body);
  const found = data.find((row) => row.key === key);
  if (found === undefined) throw new Error(`Falta ${key}`);
  return found;
}

function pendingOf(row: TaxParameterSummary, index = 0): TaxParameterVersion {
  const value = row.pending[index];
  if (value === undefined) throw new Error('No hay valores por autorizar');
  return value;
}

function decide(person: Person, value: { id: string; version: number }, body: object) {
  return scenario
    .post(`${PATH}/versions/${value.id}/decision`, person.session, body)
    .set('If-Match', `"${String(value.version)}"`);
}

const APPROVE = { decision: 'approve' };

describe('valores iniciales', () => {
  it('no rigen hasta autorizarlos, en orden, y el anterior termina el día antes', async () => {
    const accountant = await scenario.person('contador-inicial', ['CONTADOR']);
    const wage = await summary(accountant, 'SALARIO_MINIMO');
    expect(wage).toMatchObject({ current: null, scheduled: null, unit: 'cop', annual: true });
    expect(wage.pending.map((row) => row.rate)).toEqual(['1750905.00', '1927746.00']);
    const early = await decide(accountant, pendingOf(wage, 1), APPROVE);
    expect(errorCode(early)).toBe('FIN_STATUS_INVALID');
    for (const index of [0, 1]) {
      expect((await decide(accountant, pendingOf(wage, index), APPROVE)).status).toBe(204);
    }
    const history = taxParameterHistoryResponseSchema.parse(
      (await scenario.get(`${PATH}/SALARIO_MINIMO/history`, accountant.session)).body,
    );
    expect(history.data.map((row) => [row.valid_from, row.valid_to, row.status])).toEqual([
      ['2027-01-01', null, 'approved'],
      ['2026-01-01', '2026-12-31', 'approved'],
    ]);
  });
});

describe('valores por confirmar', () => {
  it('uno por confirmar no se autoriza hasta corregirlo', async () => {
    const accountant = await scenario.person('contador-uvt', ['CONTADOR']);
    const finance = await scenario.person('finanzas-uvt', ['ADMIN_FINANCIERO']);
    const uvt = await summary(accountant, 'UVT');
    expect((await decide(finance, pendingOf(uvt, 0), APPROVE)).status).toBe(204);
    const next = pendingOf(uvt, 1);
    expect(errorCode(await decide(finance, next, APPROVE))).toBe('FIN_TAX_TENTATIVE');
    const fixed = { rate: '55700', legal_basis: 'Resolución de prueba de la DIAN.' };
    const path = `${PATH}/versions/${next.id}`;
    expect((await scenario.put(path, accountant, fixed, next.version)).status).toBe(204);
    expect(errorCode(await decide(finance, next, APPROVE))).toBe('VERSION_CONFLICT');
    const corrected = pendingOf(await summary(accountant, 'UVT'));
    expect(errorCode(await decide(accountant, corrected, APPROVE))).toBe(
      'FIN_SEGREGATION_REQUIRED',
    );
    expect((await decide(finance, corrected, APPROVE)).status).toBe(204);
    expect(await auditActions(scenario.db, scenario.tenant.id, next.id)).toEqual([
      'finance.tax_parameter.correct:success',
      'finance.tax_parameter.update:success',
    ]);
  });
});

/** Carga un parámetro laboral nuevo. */
async function propose(person: Person, key: string, overrides: object = {}) {
  return scenario.post(`${PATH}/versions`, person.session, {
    key,
    label: 'Parámetro de prueba',
    group: 'social_security',
    unit: 'percent',
    rate: '1.234',
    valid_from: scenario.day(-20),
    legal_basis: 'Ley de prueba, art. 1.',
    ...overrides,
  });
}

describe('carga y rechazo', () => {
  it('el rechazo exige motivo, queda en el historial y libera la fecha', async () => {
    const accountant = await scenario.person('contador-carga', ['CONTADOR']);
    const finance = await scenario.person('finanzas-rechaza', ['ADMIN_FINANCIERO']);
    expect((await propose(accountant, 'APORTE_PRUEBA')).status).toBe(204);
    expect(errorCode(await propose(finance, 'APORTE_PRUEBA'))).toBe('FIN_STATUS_INVALID');
    const value = pendingOf(await summary(finance, 'APORTE_PRUEBA'));
    expect(value).toMatchObject({ rate: '1.234', created_by: { id: accountant.id } });
    expect((await decide(finance, value, { decision: 'reject' })).status).toBe(422);
    const rejection = { decision: 'reject', note: 'La tarifa no es la de la ley.' };
    expect((await decide(finance, value, rejection)).status).toBe(204);
    expect(errorCode(await decide(finance, value, APPROVE))).toBe('FIN_STATUS_INVALID');
    expect((await propose(accountant, 'APORTE_PRUEBA')).status).toBe(204);
    const history = taxParameterHistoryResponseSchema.parse(
      (await scenario.get(`${PATH}/APORTE_PRUEBA/history`, finance.session)).body,
    );
    expect(history.data.map((row) => row.status)).toEqual(['proposed', 'rejected']);
  });

  it('rechaza un porcentaje imposible y un IVA en pesos', async () => {
    const accountant = await scenario.person('contador-limites', ['CONTADOR']);
    const over = await propose(accountant, 'APORTE_ALTO', { rate: '101' });
    expect(errorCode(over)).toBe('FIN_RECORD_INVALID');
    const pesos = await propose(accountant, 'IVA_PESOS', { group: 'vat', unit: 'cop' });
    expect(errorCode(pesos)).toBe('FIN_RECORD_INVALID');
  });
});

describe('permisos, aislamiento y cotizaciones', () => {
  it('Dirección y Comercial no autorizan, y otra empresa no ve el valor', async () => {
    const accountant = await scenario.person('contador-permisos', ['CONTADOR']);
    const value = pendingOf(await summary(accountant, 'GMF'));
    for (const person of [await scenario.director(), await scenario.sales()]) {
      expect(errorCode(await decide(person, value, APPROVE))).toBe('PERMISSION_DENIED');
    }
    const other = await scenario.person('contador-otra', ['CONTADOR'], {
      tenantId: scenario.otherTenant.id,
    });
    expect((await decide(other, value, APPROVE)).status).toBe(404);
    const path = `${PATH}/versions/${value.id}`;
    const fixed = { rate: '5', legal_basis: 'Ley de prueba, art. 2.' };
    expect((await scenario.put(path, other, fixed, value.version)).status).toBe(404);
  });

  it('una retención autorizada no se puede usar como impuesto de un servicio', async () => {
    await scenario.approveTax('RETEIVA');
    const sales = await scenario.sales();
    const response = await scenario.post('/v1/crm/services', sales.session, {
      name: `Servicio ${String(Date.now())}`,
      description: 'Servicio de prueba para impuestos.',
      unit: 'hour',
      base_price: '95000',
      tax_key: 'RETEIVA',
    });
    expect(errorCode(response)).toBe('CRM_TAX_INVALID');
  });
});

describe('recordatorio', () => {
  it('en diciembre avisa a Finanzas lo pendiente y lo que cambia el 1 de enero', async () => {
    const finance = await scenario.person('finanzas-aviso', ['ADMIN_FINANCIERO']);
    const at = new Date(fromCalendarDate('2030-12-16').getTime() + 17 * 3_600_000);
    await remindTaxParameters({ database: scenario.db, clock: { now: () => at } });
    const event = await scenario.inTenant((tx) =>
      tx.outboxEvent.findFirstOrThrow({ where: { eventType: 'fin.parameters.pending' } }),
    );
    expect(event.payload).toMatchObject({ missing: 3, year: 2031 });
    expect((event.payload as { recipients: string[] }).recipients).toContain(finance.id);
  });
});
