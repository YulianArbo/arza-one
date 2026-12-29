import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { json, mockApi, noContent, renderWithApi, SESSION } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { RequireSession } from '../session/session-provider';
import { EmployeeChanges } from './employee-changes';

// Cambios de datos protegidos (B51, E5.2): el colaborador pide el valor nuevo con su soporte en
// PDF; Talento Humano ve el valor (de la cuenta, solo los cuatro últimos) y abre el soporte.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/app/perfil',
}));

const EMPLOYEE = '01999a00-0000-7000-8000-0000000aa001';
const ITEM = '01999a00-0000-7000-8000-0000000aa010';
const FILE_ID = '01999a00-0000-7000-8000-0000000aa020';
const CREATED = '2026-12-09T15:00:00.000Z';
const MINE = '/v1/hr/me/change-requests';
const STAFF = `/v1/hr/employees/${EMPLOYEE}/change-requests`;

const BANKS = {
  key: 'banks',
  name: 'Bancos',
  description: null,
  item_count: 1,
  items: [
    {
      id: ITEM,
      code: 'BANCO_FICTICIO',
      label: 'Banco Ficticio',
      sort_order: 10,
      is_active: true,
      version: 1,
    },
  ],
};

const UPLOADS = {
  'POST /v1/hr/me/file/uploads': () =>
    json(
      {
        id: FILE_ID,
        upload_url: 'http://api.test/v1/files/uploads/soporte',
        expires_at: '2026-12-09T16:00:00.000Z',
      },
      201,
    ),
  'PUT /v1/files/uploads/soporte': () => noContent(),
  'GET /v1/files': () =>
    json({
      data: [
        {
          id: FILE_ID,
          file_name: 'certificacion.pdf',
          mime_type: 'application/pdf',
          size_bytes: 2048,
          sha256: null,
          status: 'available',
          rejection: null,
          created_at: CREATED,
        },
      ],
    }),
};

const CATALOGS = {
  'GET /v1/catalogs/banks': () => json(BANKS),
  'GET /v1/catalogs/identification_types': () =>
    json({ ...BANKS, key: 'identification_types', items: [] }),
};

const BANK_CHANGE = {
  id: ITEM,
  field: 'bank_account',
  status: 'requested',
  reason: 'Cambié de banco.',
  response: null,
  requested_value: {
    field: 'bank_account',
    bank: 'BANCO_FICTICIO',
    account_type: 'savings',
    last4: '4321',
  },
  has_support: true,
  applied_at: null,
  created_at: CREATED,
  version: 1,
};

const LEGACY = {
  ...BANK_CHANGE,
  field: 'position',
  status: 'resolved',
  response: 'Cargo confirmado',
  requested_value: null,
  has_support: false,
};

type User = ReturnType<typeof userEvent.setup>;

/** Llena el cambio de cuenta y espera a que el antivirus deje disponible la certificación. */
async function fillBankChange(user: User): Promise<void> {
  const dialog = await screen.findByRole('dialog');
  await user.selectOptions(await within(dialog).findByLabelText('Banco'), 'BANCO_FICTICIO');
  await user.selectOptions(within(dialog).getByLabelText('Tipo de cuenta'), 'savings');
  await user.type(within(dialog).getByLabelText('Número de la cuenta'), '00987654321');
  await user.type(within(dialog).getByLabelText('Motivo de la solicitud'), 'Cambié de banco.');
  await user.upload(
    within(dialog).getByLabelText('Certificación bancaria, en PDF'),
    new File(['x'], 'certificacion.pdf', { type: 'application/pdf' }),
  );
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeVisible();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function render(employeeId?: string): void {
  renderWithApi(
    <RequireSession kind="internal">
      {employeeId === undefined ? <EmployeeChanges /> : <EmployeeChanges employeeId={employeeId} />}
    </RequireSession>,
  );
}

it('pide el cambio de cuenta con el valor nuevo y la certificación en PDF', async () => {
  const user = userEvent.setup();
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    ...UPLOADS,
    ...CATALOGS,
    ['GET ' + MINE]: () => json({ data: [LEGACY] }),
    ['POST ' + MINE]: () => json({ id: EMPLOYEE }, 201),
  });
  render();
  await openRow('Resuelta');
  expect(await screen.findByText(/Cargo confirmado/u)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Cambiar mi cuenta de nómina' }));
  await fillBankChange(user);
  await user.click(screen.getByRole('button', { name: 'Radicar solicitud' }));
  await vi.waitFor(() => {
    expect(sent.find((call) => call.method === 'POST' && call.path === MINE)?.body).toEqual({
      value: {
        field: 'bank_account',
        bank: 'BANCO_FICTICIO',
        account_type: 'savings',
        account_number: '00987654321',
      },
      support_file_id: FILE_ID,
      reason: 'Cambié de banco.',
    });
  });
});

it('muestra a Talento Humano los cuatro últimos, abre el soporte y advierte antes de aprobar', async () => {
  const user = userEvent.setup();
  const url = 'http://api.test/descargas/soporte';
  const open = vi.fn();
  vi.stubGlobal('open', open);
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    ...CATALOGS,
    ['GET ' + STAFF]: () => json({ data: [BANK_CHANGE] }),
    [`POST ${STAFF}/${ITEM}/support-link`]: () =>
      json({ url, expires_at: '2026-12-09T16:00:00.000Z' }),
  });
  render(EMPLOYEE);
  await openRow('Cuenta bancaria');
  expect(await screen.findByText(/Banco Ficticio · Ahorros •••• 4321/u)).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: 'Abrir soporte del cambio de cuenta bancaria' }),
  );
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith(url, '_self');
  });
  await user.click(screen.getByRole('button', { name: 'Registrar decisión' }));
  expect(await screen.findByText(/Finanzas debe aprobarla/u)).toBeVisible();
  expect(screen.getByRole('option', { name: 'Aprobada' })).toBeInTheDocument();
});
