import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openRow } from '../../test-support/hr-fixtures';
import { Screen } from '../../test-support/core-fixtures';
import { SESSION, json, mockApi, noContent, renderWithApi } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { formatTaxValue, typedValue } from './tax-parameter-data';
import { TaxParametersPanel } from './tax-parameters-panel';

// Parámetros tributarios y laborales (B52, etapa 5): por grupos, con carga, autorización por otra
// persona, rechazo con motivo e historial.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/finanzas/parametros-tributarios',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const FINANCE: readonly PermissionCode[] = [
  'finance.tax_parameter.manage',
  'finance.tax_parameter.approve',
];

const VERSION = {
  id: '01999a00-0000-7000-8000-0000000e0001',
  rate: '19.00',
  valid_from: '2026-01-01',
  valid_to: null,
  legal_basis: 'Estatuto Tributario, art. 468.',
  status: 'approved',
  tentative: false,
  created_at: '2026-01-01T05:00:00.000Z',
  created_by: null,
  mine: false,
  decided_at: null,
  decided_by: null,
  decision_note: null,
  version: 1,
};

const PROPOSED = { ...VERSION, status: 'proposed', valid_from: '2027-01-01', version: 3 };

const VAT = {
  key: 'IVA_GENERAL',
  label: 'IVA general',
  group: 'vat',
  unit: 'percent',
  annual: false,
  current: VERSION,
  scheduled: null,
  pending: [],
};

function wage(overrides: object = {}) {
  const pending = {
    ...PROPOSED,
    id: '01999a00-0000-7000-8000-0000000e0002',
    rate: '1927746.00',
    ...overrides,
  };
  return {
    ...VAT,
    key: 'SALARIO_MINIMO',
    label: 'Salario mínimo',
    group: 'salary',
    unit: 'cop',
    annual: true,
    current: null,
    pending: [pending],
  };
}

function show(data: readonly object[], permissions = FINANCE) {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    'GET /v1/finance/tax-parameters': () => json({ data }),
    'GET /v1/finance/tax-parameters/IVA_GENERAL/history': () =>
      json({ key: 'IVA_GENERAL', label: 'IVA general', data: [VERSION] }),
    'POST /v1/finance/tax-parameters/versions': () => noContent(),
    'PUT /v1/finance/tax-parameters/versions/01999a00-0000-7000-8000-0000000e0002': () =>
      noContent(),
    'POST /v1/finance/tax-parameters/versions/01999a00-0000-7000-8000-0000000e0002/decision': () =>
      noContent(),
  });
  renderWithApi(
    <Screen>
      <TaxParametersPanel />
    </Screen>,
  );
  return sent;
}

async function bodySent(sent: ReturnType<typeof mockApi>, method: string): Promise<unknown> {
  await vi.waitFor(() => {
    expect(sent.some((request) => request.method === method)).toBe(true);
  });
  return sent.find((request) => request.method === method)?.body;
}

describe('formato de los valores', () => {
  it('muestra cada unidad y entiende los pesos con puntos de miles', () => {
    expect(formatTaxValue('percent', '0.522')).toBe('0,522 %');
    expect(formatTaxValue('per_thousand', '9.66')).toBe('9,66 por mil');
    expect(formatTaxValue('uvt', '2.00')).toBe('2 UVT');
    expect(formatTaxValue('cop', '1927746.00')).toMatch(/1\.927\.746/u);
    expect(typedValue('cop', '1.927.746')).toBe('1927746');
    expect(typedValue('percent', '0,522')).toBe('0.522');
  });
});

describe('consulta', () => {
  it('agrupa los parámetros, filtra los pendientes y abre el historial', async () => {
    show([VAT, wage()]);
    expect(await screen.findByText(/Hoy: 19 %, desde el 01\/01\/2026/u)).toBeVisible();
    expect(screen.getByText('Sin valor vigente hoy')).toBeVisible();
    await openRow('IVA general');
    await userEvent.click(screen.getByRole('button', { name: 'Historial de IVA general' }));
    expect(await screen.findByRole('table')).toHaveTextContent('Sigue vigente');
    await userEvent.keyboard('{Escape}');
    await userEvent.selectOptions(screen.getByLabelText('Mostrar'), 'Por autorizar (1)');
    expect(screen.queryByText(/Hoy: 19 %/u)).toBeNull();
    expect(screen.getByText('Salario mínimo')).toBeVisible();
  });
});

describe('carga', () => {
  it('no continúa sin los datos obligatorios y carga un parámetro nuevo', async () => {
    const sent = show([VAT]);
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar un valor' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByLabelText('Parámetro'), '__nuevo__');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cargar valor' }));
    expect(within(dialog).getByText('Escriba el nombre del parámetro.')).toBeVisible();
    await userEvent.type(within(dialog).getByLabelText(/^Clave/u), 'ica_medellin');
    await userEvent.type(within(dialog).getByLabelText(/^Nombre/u), 'ICA de Medellín');
    await userEvent.selectOptions(within(dialog).getByLabelText('Unidad'), 'per_thousand');
    await userEvent.type(within(dialog).getByLabelText(/^Valor en por mil/u), '9,66');
    await userEvent.type(within(dialog).getByLabelText(/^Fundamento legal/u), 'Acuerdo de prueba.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cargar valor' }));
    expect(await bodySent(sent, 'POST')).toMatchObject({
      key: 'ICA_MEDELLIN',
      group: 'other_tax',
      unit: 'per_thousand',
      rate: '9.66',
    });
  });
});

describe('autorización', () => {
  it('otra persona autoriza el valor o lo rechaza con un motivo', async () => {
    const sent = show([wage()]);
    const name = 'Salario mínimo desde el 01/01/2027';
    await openRow('Salario mínimo');
    await userEvent.click(await screen.findByRole('button', { name: `Rechazar ${name}` }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rechazar valor' }));
    expect(sent.some((request) => request.method === 'POST')).toBe(false);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: `Autorizar ${name}` }));
    expect(await bodySent(sent, 'POST')).toEqual({ decision: 'approve', note: null });
  });

  it('quien lo cargó no lo autoriza', async () => {
    show([wage({ mine: true })]);
    await openRow('Salario mínimo');
    expect(await screen.findByText('Lo autoriza otra persona')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Autorizar/u })).toBeNull();
  });

  it('uno por confirmar se corrige antes de autorizarlo', async () => {
    const sent = show([wage({ tentative: true })]);
    await openRow('Salario mínimo');
    expect(await screen.findByText('Por confirmar')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Autorizar/u })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /^Corregir Salario mínimo/u }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText('Por confirmar'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar corrección' }));
    expect(await bodySent(sent, 'PUT')).toEqual({
      rate: '1927746',
      legal_basis: VERSION.legal_basis,
      tentative: false,
    });
  });
});
