import {
  funnelReportSchema,
  opportunityListResponseSchema,
  serviceListResponseSchema,
  taxParameterListResponseSchema,
} from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { errorCode } from '../iam/support/iam-fixtures.js';
import { QuoteScenario, item } from './support/quote-scenario.js';

// Bordes del portafolio, las oportunidades y las cotizaciones (B23): búsquedas, filtros y los
// errores de versión, de impuesto y de PDF que la ficha muestra al usuario.

const scenario = new QuoteScenario('crm bordes de cotizaciones');

function serviceBody(name: string, overrides: object = {}): Record<string, unknown> {
  return {
    name,
    description: 'Horas de consultoría.',
    unit: 'hour',
    base_price: '90000',
    tax_key: 'IVA_GENERAL',
    ...overrides,
  };
}

describe('servicios del portafolio', () => {
  it('busca por nombre y rechaza cambios sobre versiones viejas, impuestos y servicios que no existen', async () => {
    const sales = await scenario.sales();
    const name = `Consultoría ${String(Date.now())}`;
    const id = await scenario.create('/v1/crm/services', sales, serviceBody(name));
    const found = serviceListResponseSchema.parse(
      (await scenario.get(`/v1/crm/services?q=${encodeURIComponent(name)}`, sales.session)).body,
    );
    expect(found.data.map((row) => row.id)).toEqual([id]);
    const badTax = serviceBody(name, { tax_key: 'NO_EXISTE' });
    expect(errorCode(await scenario.put(`/v1/crm/services/${id}`, sales, badTax, 1))).toBe(
      'CRM_TAX_INVALID',
    );
    const stale = serviceBody(name, { base_price: '91000' });
    expect(errorCode(await scenario.put(`/v1/crm/services/${id}`, sales, stale, 9))).toBe(
      'VERSION_CONFLICT',
    );
    const missing = await scenario.put(
      '/v1/crm/services/0190a000-0000-7000-8000-000000000000',
      sales,
      stale,
      1,
    );
    expect(errorCode(missing)).toBe('CRM_NOT_FOUND');
  });
});

describe('filtros de oportunidades', () => {
  it('filtra por etapa y por responsable', async () => {
    const sales = await scenario.sales();
    const id = await scenario.opportunity(sales, { owner_id: sales.id });
    const detail = await scenario.opportunityDetail(sales, id);
    const query = `view=all&stage=${detail.stage}&owner_id=${sales.id}&party_id=${detail.party.id}`;
    const response = await scenario.get(`/v1/crm/opportunities?${query}`, sales.session);
    expect(response.status, response.text).toBe(200);
    const list = opportunityListResponseSchema.parse(response.body);
    expect(list.data.map((row) => row.id)).toEqual([id]);
  });
});

describe('decisión y envío de la cotización', () => {
  it('no aprueba con una versión vieja ni envía antes de tener el PDF', async () => {
    const sales = await scenario.sales();
    const id = await scenario.quote(sales, { items: [item({ discount_percent: '20' })] });
    expect((await scenario.step(sales, id, 'submit')).status).toBe(204);
    const director = await scenario.director();
    const { version } = await scenario.quoteDetail(sales, id);
    const stale = scenario.action(`/v1/crm/quotes/${id}/actions/approve`, director, version - 1);
    expect(errorCode(await stale)).toBe('VERSION_CONFLICT');
    expect((await scenario.step(director, id, 'approve')).status).toBe(204);
    const send = await scenario.step(sales, id, 'send', {
      recipient_name: 'Clara Cliente',
      recipient_email: 'clara@example.com',
    });
    expect(errorCode(send)).toBe('CRM_QUOTE_PDF_NOT_READY');
  });
});

describe('periodo del informe del embudo', () => {
  it('acepta un periodo abierto por cualquiera de sus dos lados', async () => {
    const sales = await scenario.sales();
    await scenario.opportunity(sales, { owner_id: sales.id });
    for (const period of [`from=${scenario.day(-1)}`, `to=${scenario.day(1)}`]) {
      const query = `owner_id=${sales.id}&${period}`;
      const response = await scenario.get(`/v1/crm/reports/funnel?${query}`, sales.session);
      expect(response.status, response.text).toBe(200);
      expect(funnelReportSchema.parse(response.body).totals.open_count).toBe(1);
    }
  });
});

describe('impuesto que aún no rige', () => {
  it('se lista sin tarifa vigente y no se puede usar todavía en una cotización', async () => {
    const accountant = await scenario.person('contador-futuro', ['CONTADOR']);
    const created = await scenario.post('/v1/finance/tax-parameters/versions', accountant.session, {
      key: 'IVA_FUTURO',
      label: 'IVA futuro',
      rate: '7',
      valid_from: scenario.day(20),
      legal_basis: 'Ley de prueba, art. 1.',
    });
    expect(created.status, created.text).toBe(204);
    await scenario.approveTax('IVA_FUTURO');
    const list = taxParameterListResponseSchema.parse(
      (await scenario.get('/v1/finance/tax-parameters', accountant.session)).body,
    );
    expect(list.data.find((tax) => tax.key === 'IVA_FUTURO')).toMatchObject({
      current: null,
      scheduled: { rate: '7.00' },
    });
    const sales = await scenario.sales();
    const opportunityId = await scenario.opportunity(sales);
    const body = scenario.quoteBody(opportunityId, { items: [item({ tax_key: 'IVA_FUTURO' })] });
    expect(errorCode(await scenario.post('/v1/crm/quotes', sales.session, body))).toBe(
      'CRM_TAX_INVALID',
    );
  });
});

describe('descarte de un prospecto nuevo', () => {
  it('sin nota, cierra su tarea con el motivo', async () => {
    const sales = await scenario.sales();
    const id = await scenario.lead(sales);
    const { version } = await scenario.leadDetail(sales, id);
    const path = `/v1/crm/leads/${id}/actions/discard`;
    const other = await scenario.action(path, sales, version, { reason: 'OTHER', note: null });
    expect(other.status, '«Otro» pide explicar cuál en la nota').toBe(422);
    const body = { reason: 'DUPLICATE', note: null };
    const discard = await scenario.action(path, sales, version, body);
    expect(discard.status, discard.text).toBe(204);
    expect(await scenario.leadDetail(sales, id)).toMatchObject({
      status: 'discarded',
      discard_note: null,
    });
    expect((await scenario.contactTasks(id)).instance?.currentState).toBe('discarded');
  });
});
