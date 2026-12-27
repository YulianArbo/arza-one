import type { PermissionCode } from '@arza/contracts';
import { screen } from '@testing-library/react';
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
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeeFinder } from './employee-finder';
import { EMPLOYEE_ID } from './hr-fixtures';

// Buscador de fichas (B52): empieza vacío, exige un dato suficiente y abre la única coincidencia.

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst/colaboradores',
  useRouter: () => ({ push, replace: vi.fn() }),
}));

beforeEach(() => {
  push.mockClear();
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const SEARCH = '/v1/hr/employees/actions/search';
const found = (id: string, last4: string) => ({
  id,
  name: 'Ana Prueba',
  position: 'Analista',
  site: 'Sede principal',
  document_last4: last4,
});

function show(
  results: readonly object[],
  permissions: readonly PermissionCode[] = ['hr.employee.read'],
): SentRequest[] {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    [`POST ${SEARCH}`]: () => json({ data: results }),
  });
  renderWithApi(
    <Screen>
      <EmployeeFinder />
    </Screen>,
  );
  return sent;
}

async function searchFor(text: string): Promise<void> {
  await userEvent.type(await screen.findByLabelText('Documento, o nombre y apellido'), text);
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
}

it('empieza sin lista y no consulta con un solo nombre', async () => {
  const sent = show([]);
  expect(await screen.findByText('No hay lista abierta')).toBeInTheDocument();
  await searchFor('Ana');
  expect(
    await screen.findByText(/número de documento completo, o el nombre y al menos un apellido/u),
  ).toBeInTheDocument();
  expect(sent.some(({ path }) => path === SEARCH)).toBe(false);
});

it('con varias coincidencias muestra lo mínimo para reconocer a la persona', async () => {
  show([found(EMPLOYEE_ID, '4050'), found('01999a00-0000-7000-8000-0000000fd299', '1122')]);
  await searchFor('Ana Prueba');
  expect(await screen.findByText(/Sede principal · documento terminado en 4050/u)).toBeVisible();
  expect(screen.getAllByRole('link', { name: 'Ana Prueba' })[0]).toHaveAttribute(
    'href',
    `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  );
  expect(push).not.toHaveBeenCalled();
});

it('con una coincidencia abre la ficha y sin ninguna lo dice', async () => {
  show([found(EMPLOYEE_ID, '4050')]);
  await searchFor('1000004050');
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledWith(`/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`);
  });
});

it('avisa cuando no encuentra a nadie', async () => {
  show([]);
  await searchFor('Nadie Conocido');
  expect(
    await screen.findByText('No encontramos a ningún colaborador con ese dato.'),
  ).toBeInTheDocument();
});

it('no deja buscar sin el permiso', async () => {
  show([], []);
  expect(await screen.findByText(/no tiene el permiso/iu)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Buscar' })).not.toBeInTheDocument();
});
