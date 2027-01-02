import type { ContractAmendment, EmployeeDetail } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  noContent,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { openRow } from '../../test-support/hr-fixtures';
import { EmployeeAmendments } from './employee-amendments';
import { EMPLOYEE_ID, employeeDetail } from './hr-fixtures';

// Lista de prórrogas y otrosíes (B51 y B52): cómo se lee cada estado y qué se puede hacer en él.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const LIST = `/v1/hr/employees/${EMPLOYEE_ID}/contract/amendments`;
const ID = '01999a00-0000-7000-8000-0000000fd901';
const TERMS = {
  ends_on: null,
  position: null,
  salary_band_label: null,
  salary: null,
  work_mode: null,
};
const ROW: ContractAmendment = {
  id: ID,
  code: 'OTR-2026-0009',
  envelope_code: null,
  kind: 'position_salary',
  effective_on: '2026-12-28',
  new_terms: {
    ...TERMS,
    position: { id: ID, name: 'Coordinadora' },
    salary_band_label: 'Banda 3',
    salary: '4500000.00',
  },
  previous_terms: null,
  status: 'in_signature',
  signers: [],
  sign_by: '2026-12-31',
  signed_on: null,
  applied_at: null,
  closed_reason: null,
  my_turn: false,
  document_available: true,
  evidence_available: false,
  preparation: null,
  version: 5,
};

function show(
  rows: readonly ContractAmendment[],
  record: EmployeeDetail = employeeDetail({ status: 'active' }),
  extra: Parameters<typeof mockApi>[0] = {},
): SentRequest[] {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () =>
      json(permissionsOf(['hr.employee.read', 'hr.employee.manage', 'hr.salary.read'])),
    [`GET ${LIST}`]: () => json({ data: rows }),
    ...extra,
  });
  renderWithApi(
    <Screen>
      <EmployeeAmendments record={record} />
    </Screen>,
  );
  return sent;
}

it('dice quién ha firmado y cuánto ganará; mientras siga abierto no se prepara otro', async () => {
  const signers = (['waiting', 'pending', 'signed', 'rejected'] as const).map((status, index) => ({
    name: `Persona ${String(index)}`,
    role: 'Firmante',
    status,
  }));
  show([{ ...ROW, signers }]);
  expect(await screen.findByText(/Coordinadora · banda Banda 3 · \$/u)).toBeVisible();
  await openRow('OTR-2026-0009');
  expect(screen.getByText(/Firma antes del 31\/12\/2026/u)).toHaveTextContent(
    'Persona 0 (en espera), Persona 1 (pendiente), Persona 2 (firmó), Persona 3 (rechazó)',
  );
  expect(screen.queryByRole('button', { name: /^Preparar/u })).toBeNull();
});

it('sin el permiso de salarios no muestra un valor inventado', async () => {
  const cancelled = { status: 'cancelled' as const, closed_reason: 'Error en el cargo' };
  show([{ ...ROW, ...cancelled, new_terms: TERMS, effective_on: null, document_available: false }]);
  expect(await screen.findByText('Cargo · banda —')).toBeVisible();
  await openRow('OTR-2026-0009');
  expect(screen.getByText('Error en el cargo')).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Anular/u })).toBeNull();
  expect(screen.getByRole('button', { name: /^Preparar otrosí de modalidad/u })).toBeVisible();
});

it('la prórroga solo se ofrece con un contrato a término fijo activo', async () => {
  const fixed = employeeDetail({ status: 'active', contract: { type: 'fixed' } });
  show([], fixed);
  expect(await screen.findByText('No hay prórrogas ni otrosíes del contrato.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preparar prórroga' })).toBeVisible();
});

it.each([
  { reason: 'todavía no está activa', record: employeeDetail() },
  {
    reason: 'no tiene el contrato firmado',
    record: employeeDetail({ status: 'active', contract: { status: 'preparing' } }),
  },
])('no se prepara nada si la persona $reason', async ({ record }) => {
  show([], record);
  expect(await screen.findByText('No hay prórrogas ni otrosíes del contrato.')).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Preparar/u })).toBeNull();
});

it('mientras se arma el PDF se puede actualizar, pero no enviar a firma', async () => {
  const preparation = { format_code: 'AN-GTH-002', document: 'pending' as const };
  show([{ ...ROW, status: 'preparing', preparation, document_available: false }]);
  await openRow('OTR-2026-0009');
  expect(await screen.findByText(/Formato oficial AN-GTH-002/u)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Ver si ya está listo' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Revisar y enviar/u })).toBeNull();
});

it('anular pide el motivo y envía la versión que se vio', async () => {
  const path = `${LIST}/${ID}/actions/cancel`;
  const sent = show([ROW], undefined, { [`POST ${path}`]: () => noContent() });
  await openRow('OTR-2026-0009');
  await userEvent.click(await screen.findByRole('button', { name: 'Anular OTR-2026-0009' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Motivo'), 'Se escribió mal el cargo');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Anular' }));
  await vi.waitFor(() => {
    const request = sent.find((item) => item.path === path);
    expect(request?.body).toEqual({ reason: 'Se escribió mal el cargo' });
    expect(request?.headers['If-Match']).toBe('"5"');
  });
});

it('si el documento no se puede abrir, lo explica', async () => {
  show([ROW], undefined, { [`POST ${LIST}/${ID}/download-link`]: () => json({}, 500) });
  await openRow('OTR-2026-0009');
  const button = { name: 'Abrir documento: OTR-2026-0009' };
  await userEvent.click(await screen.findByRole('button', button));
  expect(await screen.findByRole('alert')).toBeVisible();
});
