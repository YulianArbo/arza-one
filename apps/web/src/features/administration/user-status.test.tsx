import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ADMIN_PERMISSIONS,
  DIRECTOR_PERMISSIONS,
  LUIS_ID,
  ROLES,
  detail,
} from '../../test-support/admin-fixtures';
import { POSITIONS } from '../../test-support/core-fixtures';
import {
  SESSION,
  apiError,
  json,
  mockApi,
  noContent,
  renderWithApi,
} from '../../test-support/fake-api';
import { RequireSession } from '../session/session-provider';
import { UserDetailPanel } from './user-detail';

// B51, E2: inactivar y reactivar una cuenta interna desde la ficha del usuario.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/administracion/usuarios/x',
}));

function Screen(): JSX.Element {
  return (
    <RequireSession kind="internal">
      <UserDetailPanel id={LUIS_ID} />
    </RequireSession>
  );
}

function serve(permissions: object, user: object, extra: Record<string, () => Response> = {}) {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissions),
    'GET /v1/roles': () => json(ROLES),
    'GET /v1/positions': () => json(POSITIONS),
    [`GET /v1/users/${LUIS_ID}`]: () => json(user),
    ...extra,
  });
}

async function submitReason(button: string, reason: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Motivo'), reason);
  await userEvent.click(within(dialog).getByRole('button', { name: button }));
  return dialog;
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('estado de la cuenta', () => {
  it('inactiva con motivo y lo envía a la API', async () => {
    const sent = serve(ADMIN_PERMISSIONS, detail(), {
      [`POST /v1/users/${LUIS_ID}/actions/deactivate`]: () => noContent(),
    });
    renderWithApi(<Screen />);
    await submitReason('Inactivar la cuenta', 'Terminó el contrato de prestación');
    expect(
      await screen.findByText('La cuenta quedó inactiva y se cerraron sus sesiones.'),
    ).toBeVisible();
    const request = sent.find(({ path }) => path.endsWith('/actions/deactivate'));
    expect(request?.body).toEqual({ reason: 'Terminó el contrato de prestación' });
  });

  it('con ficha activa no ofrece inactivar y remite a Talento Humano', async () => {
    serve(ADMIN_PERMISSIONS, detail({ position_managed: true }));
    renderWithApi(<Screen />);
    expect(await screen.findByText(/registre el retiro en Talento Humano/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Inactivar la cuenta' })).toBeNull();
  });

  it('una cuenta inactiva se reactiva y muestra el error de la API sin cerrar la ventana', async () => {
    serve(ADMIN_PERMISSIONS, detail({ status: 'inactive' }), {
      [`POST /v1/users/${LUIS_ID}/actions/reactivate`]: () =>
        apiError(409, 'USER_STATE_INVALID', 'Solo se reactiva una cuenta inactiva.'),
    });
    renderWithApi(<Screen />);
    expect(screen.queryByRole('button', { name: 'Inactivar la cuenta' })).toBeNull();
    const dialog = await submitReason('Reactivar la cuenta', 'Vuelve a la empresa este mes');
    expect(await within(dialog).findByText('Solo se reactiva una cuenta inactiva.')).toBeVisible();
  });

  it('sin los permisos no ve el estado de la cuenta', async () => {
    serve(DIRECTOR_PERMISSIONS, detail({ status: 'inactive', security: null }));
    renderWithApi(<Screen />);
    expect(await screen.findByRole('heading', { name: 'Luis Gómez' })).toBeVisible();
    expect(screen.queryByText('Estado de la cuenta')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reactivar la cuenta' })).toBeNull();
  });
});
