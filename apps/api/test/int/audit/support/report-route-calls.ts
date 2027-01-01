import type { AccessScenario } from '../../iam/support/access-scenario.js';
import type { RouteCall } from './project-route-calls.js';
import { monthsBefore } from '../../fin/support/ledger-steps.js';
import { day } from './contract-steps.js';

// Descarga de los reportes en Excel (B52, etapa 6) para el recorrido de escrituras: cada descarga
// queda en el historial y en la auditoría.

const YEAR = { year: 2026 };

function call(
  report: string,
  role: 'ADMIN_FINANCIERO' | 'DIRECCION' | 'TALENTO_HUMANO' | 'SST',
  body: object = {},
): RouteCall {
  return async (s) => {
    const person = await s.person(`reporte-${report}`, [role]);
    return { test: s.post(`/v1/reports/${report}/export`, person.session, body) };
  };
}

async function closedPayroll(s: AccessScenario): ReturnType<RouteCall> {
  const hr = await s.person('reporte-nomina', ['TALENTO_HUMANO']);
  const period = monthsBefore(day(s, 0), 40);
  const close = { period, confirm: true };
  await s.post('/v1/hr/payroll-novelties/close-period', hr.session, close).expect(204);
  return { test: s.post('/v1/reports/payroll/export', hr.session, { period }) };
}

export const REPORT_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/reports/income/export': call('income', 'ADMIN_FINANCIERO'),
  'POST /v1/reports/expenses/export': call('expenses', 'ADMIN_FINANCIERO'),
  'POST /v1/reports/petty-cash/export': call('petty-cash', 'ADMIN_FINANCIERO'),
  'POST /v1/reports/costs/export': call('costs', 'ADMIN_FINANCIERO', YEAR),
  'POST /v1/reports/budget/export': call('budget', 'ADMIN_FINANCIERO', YEAR),
  'POST /v1/reports/reconciliations/export': call('reconciliations', 'ADMIN_FINANCIERO', YEAR),
  'POST /v1/reports/accounting/export': call('accounting', 'ADMIN_FINANCIERO', {
    period: '2026-01',
  }),
  'POST /v1/reports/active-breaks/export': call('active-breaks', 'SST', { period: '2026-01' }),
  'POST /v1/reports/staff/export': call('staff', 'TALENTO_HUMANO'),
  'POST /v1/reports/labor-contracts/export': call('labor-contracts', 'TALENTO_HUMANO'),
  'POST /v1/reports/payroll/export': closedPayroll,
  'POST /v1/reports/contracts/export': call('contracts', 'DIRECCION'),
  'POST /v1/reports/projects/export': call('projects', 'DIRECCION'),
};
