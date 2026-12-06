import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { AUTHORIZATION_NOTICE, permissionsOf } from '../../test-support/party-fixtures';
import { EMPLOYEE_ID } from './hr-fixtures';
import { PositionReviews } from './position-reviews';
import { RegisterEmployee } from './register-employee';

// Ficha del personal que ya trabajaba (B51, E1): sin selección ni firma electrónica, con la
// autorización de datos del colaborador y la cuenta vinculada o invitada. Datos ficticios.

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push, replace: vi.fn() }),
}));

const HR: readonly PermissionCode[] = ['hr.employee.read', 'hr.employee.manage'];
const ID = (n: number) => `01999a00-0000-7000-8000-0000000fd5${String(n).padStart(2, '0')}`;
const NOTICE = {
  ...AUTHORIZATION_NOTICE,
  key: 'authorization_employee',
  label: 'Autorización del colaborador',
  purposes: ['EMPLOYMENT'],
};
const BANDS = {
  key: 'hr_salary_bands',
  name: 'Bandas salariales',
  description: null,
  item_count: 1,
  items: [
    { id: ID(1), code: 'BANDA_1', label: 'Banda 1', sort_order: 10, is_active: true, version: 1 },
  ],
};
const ACCOUNT = {
  id: ID(2),
  name: 'Mario Prueba',
  email: 'mario.prueba@empresa.test',
  account_number: null,
  inactive: false,
};

function serve(permissions: readonly PermissionCode[], extra: object = {}): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    'GET /v1/files': () => json({ data: [] }),
    'GET /v1/hr/vacancies/positions': () => json({ data: [{ id: ID(3), name: 'Analista' }] }),
    'GET /v1/hr/linkable-accounts': () => json({ data: [ACCOUNT] }),
    'GET /v1/hr/employee-authorization-notices': () => json({ data: [NOTICE] }),
    'GET /v1/catalogs/hr_salary_bands': () => json(BANDS),
    'GET /v1/hr/position-reviews': () => json({ data: [] }),
    'POST /v1/hr/employees': () => json({ id: EMPLOYEE_ID, user_id: ID(2), invited: false }, 201),
    ...extra,
  });
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
});

async function fillPerson(dialog: HTMLElement): Promise<void> {
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.type(await within(dialog).findByLabelText('Nombres'), 'Mario');
  await userEvent.type(field('Apellidos'), 'Prueba');
  await userEvent.type(field('Número de documento'), '1000000001');
  await userEvent.type(field('Correo personal'), 'mario@correo.test');
}

async function fillEmployment(dialog: HTMLElement): Promise<void> {
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.selectOptions(field('Cargo principal'), ID(3));
  await userEvent.type(field('Fecha de ingreso a la empresa'), '2024-02-01');
  await userEvent.selectOptions(field('Tipo de contrato'), 'indefinite');
  await userEvent.selectOptions(field('Modalidad'), 'on_site');
  await vi.waitFor(() => {
    expect(within(field('Banda salarial')).getByText('Banda 1')).toBeInTheDocument();
  });
  await userEvent.selectOptions(field('Banda salarial'), 'BANDA_1');
  await userEvent.type(field('Salario mensual en pesos'), '3500000');
}

async function fillConsent(dialog: HTMLElement): Promise<void> {
  const notice = within(dialog).queryByLabelText('Texto de autorización');
  if (notice instanceof HTMLSelectElement) {
    await userEvent.selectOptions(notice, AUTHORIZATION_NOTICE.id);
  }
  await userEvent.click(within(dialog).getByLabelText('EMPLOYMENT'));
  await userEvent.selectOptions(within(dialog).getByLabelText('Cómo se obtuvo'), 'digital');
  await userEvent.type(within(dialog).getByLabelText('Fecha de la autorización'), '2026-12-01');
  await userEvent.click(within(dialog).getByLabelText(/La persona autorizó el tratamiento/));
}

it('vincula una cuenta existente, envía la llave de la operación y abre la ficha', async () => {
  const sent = serve(HR);
  renderWithApi(
    <Screen>
      <RegisterEmployee />
    </Screen>,
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Registrar colaborador actual' }),
  );
  const dialog = await screen.findByRole('dialog');
  await fillPerson(dialog);
  await fillEmployment(dialog);
  await userEvent.selectOptions(
    within(dialog).getByLabelText('Cuenta existente (déjela vacía para invitar)'),
    ID(2),
  );
  await fillConsent(dialog);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar colaborador' }));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledWith(`/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`);
  });
  const request = sent.find((item) => item.method === 'POST');
  expect(request?.headers['Idempotency-Key']).toBeTruthy();
  expect(request?.body).toMatchObject({
    position_id: ID(3),
    hire_date: '2024-02-01',
    salary_band: 'BANDA_1',
    contract_file_id: null,
    account: { mode: 'link', user_id: ID(2) },
    person: { first_name: 'Mario', last_name: 'Prueba' },
  });
});

it('sin permiso de gestión no ofrece el registro ni la lista de cargos por confirmar', async () => {
  const sent = serve(['hr.employee.read']);
  renderWithApi(
    <Screen>
      <RegisterEmployee />
      <PositionReviews />
    </Screen>,
  );
  await vi.waitFor(() => {
    expect(sent.some((item) => item.path === '/v1/me/permissions')).toBe(true);
  });
  expect(screen.queryByRole('button', { name: 'Registrar colaborador actual' })).toBeNull();
  expect(sent.some((item) => item.path === '/v1/hr/position-reviews')).toBe(false);
});

it('lista las fichas con el cargo por confirmar', async () => {
  serve(HR, {
    'GET /v1/hr/position-reviews': () =>
      json({
        data: [
          {
            employee: { id: EMPLOYEE_ID, name: 'Ana Prueba' },
            position: { id: ID(3), name: 'Analista' },
            account_position: null,
          },
        ],
      }),
  });
  renderWithApi(
    <Screen>
      <PositionReviews />
    </Screen>,
  );
  expect(await screen.findByRole('heading', { name: 'Cargos por confirmar (1)' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Ana Prueba' })).toHaveAttribute(
    'href',
    `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  );
  expect(screen.getByText(/Cuenta: sin cargo/)).toBeInTheDocument();
});
