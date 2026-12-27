import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  SESSION,
  apiError,
  json,
  mockApi,
  noContent,
  renderWithApi,
} from '../../test-support/fake-api';
import { RequireSession } from '../session/session-provider';
import { MY_SPACE } from '../hr/hr-b36-fixtures';
import { ProfilePanel } from './profile-panel';

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navigation.replace }),
  usePathname: () => '/app/perfil',
}));

const ME = {
  ...SESSION.user,
  last_login_at: '2026-10-09T20:15:00.000Z',
  password_changed_at: null,
  has_photo: false,
  account_number: 'U-0001',
};

const NEW_PASSWORD = 'arepa de choclo con queso';
const HR_PERMISSIONS = { roles: [], permissions: [{ code: 'hr.employee.read', scope: 'own' }] };

function renderProfile(): void {
  renderWithApi(
    <RequireSession kind="internal">
      <ProfilePanel />
    </RequireSession>,
  );
}

async function changePassword(current: string): Promise<void> {
  const user = userEvent.setup({ delay: null });
  await user.type(await screen.findByLabelText('Contraseña actual'), current);
  await user.type(screen.getByLabelText('Contraseña nueva'), NEW_PASSWORD);
  await user.type(screen.getByLabelText('Repita la contraseña'), NEW_PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

beforeEach(() => {
  navigation.replace.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mi perfil', () => {
  it('muestra los datos con fechas en formato colombiano', async () => {
    mockApi({ 'GET /v1/auth/session': () => json(SESSION), 'GET /v1/me': () => json(ME) });
    renderProfile();
    expect(await screen.findByText('ana@demo-uno.test')).toBeVisible();
    expect(screen.getByText(/^09\/10\/2026,? 3:15/)).toBeVisible();
    expect(screen.getByText('—')).toBeVisible();
  });

  it('si no carga, lo explica con el código para soporte', async () => {
    mockApi({
      'GET /v1/auth/session': () => json(SESSION),
      'GET /v1/me': () => apiError(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado.'),
    });
    renderProfile();
    expect(
      await screen.findByText('Ocurrió un error inesperado.', {}, { timeout: 5000 }),
    ).toBeVisible();
    expect(screen.getByText(/corr-1234/)).toBeVisible();
  });

  it('agrupa los datos, los controles de acceso y los avisos por sección', async () => {
    mockApi({ 'GET /v1/auth/session': () => json(SESSION), 'GET /v1/me': () => json(ME) });
    renderProfile();
    const account = await screen.findByRole('region', { name: 'Cuenta y foto' });
    const security = screen.getByRole('region', { name: 'Seguridad y accesos' });
    const preferences = screen.getByRole('region', { name: 'Preferencias' });
    expect(await within(account).findByText('U-0001')).toBeVisible();
    expect(within(security).getByRole('link', { name: 'Ver sesiones activas' })).toBeVisible();
    expect(within(preferences).getByRole('link', { name: 'Preferencias de aviso' })).toBeVisible();
  });
});

it('muestra la banda salarial y omite el valor exacto del contrato', async () => {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me': () => json(ME),
    'GET /v1/me/permissions': () => json(HR_PERMISSIONS),
    'GET /v1/hr/me': () => json({ employment: { ...MY_SPACE.employment, salary: '7123456.00' } }),
  });
  renderProfile();
  const labor = await screen.findByRole('region', { name: 'Información laboral' });
  expect(await within(labor).findByText('Banda 2')).toBeVisible();
  expect(within(labor).queryByText(/7123456|7[. ]123[. ]456/u)).not.toBeInTheDocument();
});

it('omite la consulta laboral cuando la cuenta carece de permiso', async () => {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me': () => json(ME),
    'GET /v1/me/permissions': () => json({ roles: [], permissions: [] }),
  });
  renderProfile();
  expect(await screen.findByText('Todavía no tiene roles asignados.')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Información laboral' })).not.toBeInTheDocument();
  expect(sent.some((request) => request.path === '/v1/hr/me')).toBe(false);
});

it('envía los cambios de contacto con la versión del expediente', async () => {
  const user = userEvent.setup();
  const contact = {
    personal_email: null,
    personal_phone: null,
    address: null,
    municipality_code: null,
    neighborhood: null,
    zone: null,
    rural_area: null,
    emergency_contact: null,
    relatives: [],
  };
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me': () => json(ME),
    'GET /v1/me/permissions': () => json(HR_PERMISSIONS),
    'GET /v1/hr/me': () => json(MY_SPACE),
    'GET /v1/hr/me/certificates': () => json({ data: [] }),
    'GET /v1/hr/me/change-requests': () => json({ data: [] }),
    'GET /v1/hr/me/contact': () => json({ version: 4, contact }),
    'PUT /v1/hr/me/contact': noContent,
  });
  renderProfile();
  await user.type(await screen.findByLabelText('Dirección'), 'Calle de prueba 20');
  await user.click(screen.getByRole('button', { name: 'Guardar datos de contacto' }));
  await vi.waitFor(() => {
    const request = sent.find((entry) => entry.method === 'PUT');
    expect(request?.body).toEqual({ ...contact, address: 'Calle de prueba 20' });
    expect(request?.headers['If-Match']).toBe('"4"');
  });
});

describe('cambiar la contraseña', () => {
  it('envía el código antifalsificación y, como se cierran las sesiones, pide entrar de nuevo', async () => {
    const sent = mockApi({
      'GET /v1/auth/session': () => json(SESSION),
      'GET /v1/me': () => json(ME),
      'POST /v1/me/password': noContent,
    });
    renderProfile();
    await changePassword('mango biche con sal y limon');
    await vi.waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('/iniciar-sesion?motivo=contrasena-cambiada');
    });
    const change = sent.find((request) => request.path === '/v1/me/password');
    expect(change?.headers['X-CSRF-Token']).toBe(SESSION.csrf_token);
    expect(change?.body).toEqual({
      current_password: 'mango biche con sal y limon',
      new_password: NEW_PASSWORD,
    });
  });
});

describe('cambiar la contraseña: errores', () => {
  it('si la contraseña actual no es correcta, lo dice y no sale de la pantalla', async () => {
    const message = 'La contraseña actual no es correcta.';
    mockApi({
      'GET /v1/auth/session': () => json(SESSION),
      'GET /v1/me': () => json(ME),
      'POST /v1/me/password': () => apiError(422, 'CURRENT_PASSWORD_INCORRECT', message),
    });
    renderProfile();
    await changePassword('no es la actual');
    expect(await screen.findByText(message)).toBeVisible();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('pide la contraseña actual antes de enviar', async () => {
    const sent = mockApi({
      'GET /v1/auth/session': () => json(SESSION),
      'GET /v1/me': () => json(ME),
    });
    renderProfile();
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Cambiar contraseña' }));
    expect(screen.getByText('Escriba su contraseña actual.')).toBeVisible();
    expect(sent.some((request) => request.method === 'POST')).toBe(false);
  });
});

describe('cambiar la contraseña: sesión vencida', () => {
  it('si la sesión venció, pide iniciar sesión de nuevo', async () => {
    mockApi({
      'GET /v1/auth/session': () => json(SESSION),
      'GET /v1/me': () => json(ME),
      'POST /v1/me/password': () => apiError(401, 'UNAUTHENTICATED', 'Debe iniciar sesión.'),
    });
    window.history.pushState(null, '', '/app/perfil');
    renderProfile();
    await changePassword('mango biche con sal y limon');
    // Vuelve a la misma pantalla al entrar, y la contraseña nunca queda en el borrador (B22B F4d).
    await vi.waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith(
        '/iniciar-sesion?motivo=sesion-vencida&volver=%2Fapp%2Fperfil',
      );
    });
    expect(window.sessionStorage.getItem('arza.form-draft')).toBeNull();
    window.history.pushState(null, '', '/');
  });
});
