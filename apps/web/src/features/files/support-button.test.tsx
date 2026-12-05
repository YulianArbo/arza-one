import type { DisciplinaryCase, PermissionCode } from '@arza/contracts';
import { act, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { JSX } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import { SESSION, apiError, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { FinanceInvoicesPanel } from '../finance/invoices-panel';
import { DisciplineAdmin } from '../hr/hr-admin-discipline';
import { PLANNED, UNSAFE } from '../sst/sst-fixtures';
import { SstIncidents } from '../sst/sst-incidents';
import { SupportButton } from './support-button';

// Soportes que se abren desde la pantalla de su registro: cada botón pide el enlace a la ruta de su
// módulo, y no aparece sin archivo ni sin permiso.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app',
}));

const ID = '01999a00-0000-7000-8000-0000000fd001';
const OTHER_ID = '01999a00-0000-7000-8000-0000000fd002';
const open = vi.fn();

beforeEach(() => {
  open.mockReset();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('open', open);
});
afterEach(() => vi.unstubAllGlobals());

function link(name: string) {
  return () => json({ url: `http://api.test/${name}`, expires_at: '2026-12-04T20:00:00.000Z' });
}

function show(ui: JSX.Element, codes: readonly PermissionCode[], routes: object): void {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(codes)),
    ...routes,
  });
  renderWithApi(<Screen>{ui}</Screen>);
}

async function click(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name }));
}

async function expectOpened(name: string): Promise<void> {
  await vi.waitFor(() => {
    expect(open).toHaveBeenLastCalledWith(`http://api.test/${name}`, '_self');
  });
}

const INVOICE = {
  id: ID,
  code: 'FAC-2026-0001',
  party: { id: OTHER_ID, name: 'Cliente ficticio' },
  milestone_id: OTHER_ID,
  requested_amount: '1000.00',
  status: 'paid',
  issue_date: '2026-11-08',
  due_date: '2026-12-08',
  subtotal: '1000.00',
  tax_total: '190.00',
  withholding_total: '0.00',
  total: '1190.00',
  fiscal_number: 'FE-001',
  fiscal_uuid: null,
  fiscal_file_id: OTHER_ID,
  paid_total: '1190.00',
  balance: '0.00',
  version: 3,
};

const CREDIT_NOTE = {
  id: OTHER_ID,
  reason: 'Ajuste ficticio',
  amount: '50.00',
  issue_date: '2026-11-11',
  fiscal_number: 'NC-001',
  fiscal_uuid: null,
  fiscal_file_id: ID,
};

it('abre factura, nota crédito y solo los recaudos que tienen soporte', async () => {
  const received = { paid_on: '2026-11-10', amount: '500.00' };
  const detail = {
    ...INVOICE,
    contract_id: null,
    void_reason: null,
    items: [],
    credit_notes: [CREDIT_NOTE],
    payments: [
      { ...received, id: ID, support_file_id: OTHER_ID },
      { ...received, id: OTHER_ID, support_file_id: null },
    ],
  };
  const path = `/v1/finance/invoices/${ID}`;
  show(<FinanceInvoicesPanel />, ['finance.invoice.read'], {
    'GET /v1/finance/invoices': () => json({ data: [INVOICE] }),
    'GET /v1/finance/invoices/billable-milestones': () => json({ data: [] }),
    [`GET ${path}`]: () => json({ data: detail }),
    [`POST ${path}/fiscal-document/download-link`]: link('factura'),
    [`POST ${path}/credit-notes/${OTHER_ID}/download-link`]: link('nota-credito'),
    [`POST ${path}/payments/${ID}/download-link`]: link('recaudo'),
  });
  await click('Ver soportes de FAC-2026-0001');
  await click('Abrir soporte: Factura FE-001');
  await expectOpened('factura');
  await click('Abrir soporte: Nota crédito NC-001');
  await expectOpened('nota-credito');
  const payments = screen.getAllByRole('button', { name: /^Abrir soporte: Recaudo/u });
  expect(payments).toHaveLength(1);
  for (const payment of payments) await userEvent.click(payment);
  await expectOpened('recaudo');
});

it('oculta el acceso sin adjunto y usa el código cuando no hay número fiscal', async () => {
  const withoutFile = { ...INVOICE, id: OTHER_ID, code: 'FAC-2026-0002', fiscal_file_id: null };
  const withoutNumber = { ...INVOICE, fiscal_number: null };
  const path = `/v1/finance/invoices/${ID}`;
  show(<FinanceInvoicesPanel />, ['finance.invoice.read'], {
    'GET /v1/finance/invoices': () => json({ data: [withoutNumber, withoutFile] }),
    'GET /v1/finance/invoices/billable-milestones': () => json({ data: [] }),
    [`GET ${path}`]: () =>
      json({
        data: {
          ...withoutNumber,
          contract_id: null,
          void_reason: null,
          items: [],
          credit_notes: [],
          payments: [],
        },
      }),
    [`POST ${path}/fiscal-document/download-link`]: link('por-codigo'),
  });
  await click('Ver soportes de FAC-2026-0001');
  await click('Abrir soporte: Factura FAC-2026-0001');
  await expectOpened('por-codigo');
  await userEvent.keyboard('{Escape}');
  expect(screen.getByText(/FAC-2026-0002/u)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ver soportes de FAC-2026-0002' })).toBeNull();
});

it('abre los documentos que tiene un proceso disciplinario', async () => {
  const summary = {
    id: ID,
    code: 'DIS-2026-0001',
    employee: { id: OTHER_ID, name: 'Ana Prueba' },
    status: 'cited',
    opened_on: '2026-11-01',
    hearing_on: '2026-11-20',
    decision: null,
    decided_on: null,
    version: 2,
  };
  const detail = {
    ...summary,
    facts: 'Hechos ficticios',
    cited_on: '2026-11-02',
    citation_file_id: OTHER_ID,
    statement: null,
    hearing_record_file_id: null,
    suspension_days: null,
    reasoning: null,
    decision_file_id: null,
  } as DisciplinaryCase;
  const path = `/v1/hr/disciplinary-cases/${ID}`;
  show(<DisciplineAdmin />, ['hr.disciplinary.manage'], {
    'GET /v1/hr/disciplinary-cases': () => json({ data: [summary] }),
    'GET /v1/hr/employees': () => json({ data: [] }),
    [`POST ${path}/read`]: () => json(detail),
    [`POST ${path}/documents/citation/download-link`]: link('citacion'),
  });
  await click('Ver el caso DIS-2026-0001');
  await click('Abrir citación: DIS-2026-0001');
  await expectOpened('citacion');
  expect(screen.queryByRole('button', { name: /Abrir acta de descargos/u })).toBeNull();
});

it('abre el acta y la decisión de un proceso cerrado, aunque no tenga citación adjunta', async () => {
  const summary = {
    id: ID,
    code: 'DIS-2026-0002',
    employee: { id: OTHER_ID, name: 'Ana Prueba' },
    status: 'decided',
    opened_on: '2026-11-01',
    hearing_on: '2026-11-20',
    decision: 'archive',
    decided_on: '2026-11-25',
    version: 5,
  };
  const path = `/v1/hr/disciplinary-cases/${ID}`;
  show(<DisciplineAdmin />, ['hr.disciplinary.manage'], {
    'GET /v1/hr/disciplinary-cases': () => json({ data: [summary] }),
    'GET /v1/hr/employees': () => json({ data: [] }),
    [`POST ${path}/read`]: () =>
      json({
        ...summary,
        facts: 'Hechos ficticios',
        cited_on: '2026-11-02',
        citation_file_id: null,
        statement: 'Explicación de la colaboradora',
        hearing_record_file_id: ID,
        suspension_days: null,
        reasoning: 'Se archiva el caso',
        decision_file_id: OTHER_ID,
      }),
    [`POST ${path}/documents/hearing_record/download-link`]: link('acta'),
    [`POST ${path}/documents/decision/download-link`]: link('decision'),
  });
  await click('Ver el caso DIS-2026-0002');
  await click('Abrir acta de descargos: DIS-2026-0002');
  await expectOpened('acta');
  await click('Abrir decisión: DIS-2026-0002');
  await expectOpened('decision');
  expect(screen.queryByRole('button', { name: /^Abrir citación/u })).toBeNull();
  expect(screen.getByText('Descargos: Explicación de la colaboradora')).toBeInTheDocument();
  expect(screen.getByText('Motivación: Se archiva el caso')).toBeInTheDocument();
});

const SST_ROUTES = {
  'GET /v1/sst/people': () => json({ data: [] }),
  'GET /v1/sst/incidents': () => json({ data: [PLANNED] }),
  [`GET /v1/sst/incidents/${PLANNED.id}`]: () => json({ ...PLANNED, photo_file_id: OTHER_ID }),
  'GET /v1/sst/unsafe-reports': () => json({ data: [{ ...UNSAFE, photo_file_id: OTHER_ID }] }),
  [`POST /v1/sst/incidents/${PLANNED.id}/photo/download-link`]: link('accidente'),
  [`POST /v1/sst/unsafe-reports/${UNSAFE.id}/photo/download-link`]: link('reporte'),
};

it('la foto de un incidente la abre quien investiga', async () => {
  show(<SstIncidents />, ['sst.read', 'sst.incident.investigate'], SST_ROUTES);
  await click(`Ver el detalle de ${PLANNED.code}`);
  await click(`Abrir foto: ${PLANNED.code}`);
  await expectOpened('accidente');
});

it('quien solo lee SST abre la foto del reporte, pero no la del incidente', async () => {
  show(<SstIncidents />, ['sst.read'], SST_ROUTES);
  await click(`Ver el detalle de ${PLANNED.code}`);
  expect(await screen.findByText(/Qué pasó/u)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: `Abrir foto: ${PLANNED.code}` })).toBeNull();
  await click(`Abrir foto: ${UNSAFE.code}`);
  await expectOpened('reporte');
});

it('mantiene el texto visible en el nombre accesible y no navega si el soporte falla', async () => {
  const path = '/v1/purchase-quotes/demo';
  show(<SupportButton path={path} label="Abrir cotización" context="Proveedor ficticio" />, [], {
    [`POST ${path}/download-link`]: () =>
      apiError(404, 'FILE_NOT_FOUND', 'No encontramos este soporte.'),
  });
  const button = await screen.findByRole('button', {
    name: 'Abrir cotización: Proveedor ficticio',
  });
  expect(button).toHaveTextContent('Abrir cotización');
  await userEvent.click(button);
  expect(await screen.findByText('No encontramos este soporte.')).toBeInTheDocument();
  expect(open).not.toHaveBeenCalled();
});

it('desactiva el botón mientras espera el enlace y lo habilita cuando termina', async () => {
  const path = '/v1/travel-expenses/demo';
  let resolveLink: (response: Response) => void = () => undefined;
  const delayedLink = new Promise<Response>((resolve) => {
    resolveLink = resolve;
  });
  const request = vi.fn(() => delayedLink);
  show(<SupportButton path={path} context="Viático ficticio" />, [], {
    [`POST ${path}/download-link`]: request,
  });
  await click('Abrir soporte: Viático ficticio');
  const pending = await screen.findByRole('button', { name: 'Abriendo…: Viático ficticio' });
  expect(pending).toBeDisabled();
  await userEvent.click(pending);
  expect(request).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
  await act(async () => {
    resolveLink(link('viatico')());
    await delayedLink;
  });
  await expectOpened('viatico');
  expect(
    await screen.findByRole('button', { name: 'Abrir soporte: Viático ficticio' }),
  ).toBeEnabled();
});
