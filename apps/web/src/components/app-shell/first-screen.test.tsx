import { screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import { SESSION, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { FirstScreen } from './first-screen';

// Portadas de Privacidad, Sitio web y Administración (D5): la primera pantalla permitida.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app',
}));

afterEach(() => vi.unstubAllGlobals());

const SCREENS = [
  { title: 'Usuarios', anyOf: ['iam.user.read'], Panel: () => <p>Lista de usuarios</p> },
  {
    title: 'Empresa',
    anyOf: ['core.tenant.update', 'core.tenant.read'],
    Panel: () => <p>Datos de la empresa</p>,
  },
];

function show(codes: Parameters<typeof permissionsOf>[0]): void {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(codes)),
  });
  renderWithApi(
    <Screen>
      <FirstScreen screens={SCREENS} />
    </Screen>,
  );
}

it('salta las pantallas sin permiso y no menciona las demás', async () => {
  show(['core.tenant.read']);
  expect(await screen.findByRole('region', { name: 'Empresa' })).toHaveTextContent(
    'Datos de la empresa',
  );
  expect(screen.queryByText('Usuarios')).toBeNull();
});

it('con varias permitidas muestra solo la primera', async () => {
  show(['iam.user.read', 'core.tenant.read']);
  expect(await screen.findByText('Lista de usuarios')).toBeVisible();
  expect(screen.queryByText('Datos de la empresa')).toBeNull();
});

it('sin ninguna permitida explica que no tiene acceso', async () => {
  show([]);
  expect(await screen.findByRole('alert')).toHaveTextContent('No tiene acceso');
});
