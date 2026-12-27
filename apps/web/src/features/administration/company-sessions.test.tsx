import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ADMIN_PERMISSIONS, DIRECTOR_PERMISSIONS } from '../../test-support/admin-fixtures';
import { SESSION, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { RequireSession } from '../session/session-provider';
import { CompanySessionsCard } from './company-sessions';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/administracion/usuarios',
}));

const NAME = 'Cerrar todas las sesiones de la empresa';

function show(permissions: object) {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissions),
    'POST /v1/sessions/actions/revoke-all': () => json({ closed: 7 }),
  });
  renderWithApi(
    <RequireSession kind="internal">
      <p>Pantalla</p>
      <CompanySessionsCard />
    </RequireSession>,
  );
  return sent;
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cerrar todas las sesiones de la empresa', () => {
  it('pide confirmación, llama a la API y dice cuántas cerró', async () => {
    const sent = show(ADMIN_PERMISSIONS);
    await userEvent.click(await screen.findByRole('button', { name: NAME }));
    expect(sent.some((r) => r.method === 'POST')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cerrar todas' }));
    expect(await screen.findByText('Sesiones cerradas: 7.')).toBeVisible();
  });

  it('sin el permiso no aparece', async () => {
    show(DIRECTOR_PERMISSIONS);
    expect(await screen.findByText('Pantalla')).toBeVisible();
    expect(screen.queryByRole('button', { name: NAME })).toBeNull();
  });
});
