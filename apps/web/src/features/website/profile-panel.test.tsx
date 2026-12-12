import type { PermissionCode } from '@arza/contracts';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, mockApi, noContent, SESSION, type SentRequest } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { sentTo, show } from '../sst/sst-test-support';
import { ProfilePanel } from './profile-panel';

// Sitio web › Datos de la empresa (vitrina inmersiva, E4, 12/2026). Datos ficticios.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/sitio-web/datos-empresa',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const MANAGER: readonly PermissionCode[] = ['web.page.manage'];
const EMPTY_SOCIAL = {
  facebook: null,
  instagram: null,
  x: null,
  linkedin: null,
  youtube: null,
  tiktok: null,
};

function profile(version: number | null) {
  return {
    legal_name: 'Empresa Ficticia S.A.S.',
    tax_id: '900000000-1',
    address: 'Calle de prueba · Bogotá',
    phone: null,
    whatsapp: null,
    email: version === null ? null : 'contacto@empresa.test',
    hours: null,
    social: EMPTY_SOCIAL,
    updated_by: null,
    version,
  };
}

function serve(version: number | null): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(MANAGER)),
    'GET /v1/site/profile': () => json(profile(version)),
    'PUT /v1/site/profile': () => noContent(),
  });
}

it('muestra lo que viene de la empresa y guarda por primera vez sin versión', async () => {
  const sent = serve(null);
  show(<ProfilePanel />);
  expect(await screen.findByText('900000000-1')).toBeVisible();
  expect(screen.getByText('Calle de prueba · Bogotá')).toBeVisible();
  await userEvent.type(screen.getByLabelText('Correo comercial'), 'ventas@empresa.test');
  await userEvent.type(screen.getByLabelText('LinkedIn'), 'https://www.linkedin.com/company/x');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar datos' }));
  const put = await vi.waitFor(() => {
    const found = sentTo(sent, '/v1/site/profile');
    expect(found).toBeDefined();
    return found;
  });
  expect(put?.headers['If-Match']).toBeUndefined();
  expect(put?.body).toMatchObject({
    email: 'ventas@empresa.test',
    phone: null,
    social: { linkedin: 'https://www.linkedin.com/company/x', facebook: null },
  });
});

it('edita con la versión que vio y no envía una red de otro dominio', async () => {
  const sent = serve(3);
  show(<ProfilePanel />);
  const facebook = await screen.findByLabelText('Facebook');
  await userEvent.type(facebook, 'https://sitio.test/perfil');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar datos' }));
  expect(await screen.findAllByText('La dirección debe ser de Facebook.')).not.toHaveLength(0);
  expect(sentTo(sent, '/v1/site/profile')).toBeUndefined();
  await userEvent.clear(facebook);
  await userEvent.click(screen.getByRole('button', { name: 'Guardar datos' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/v1/site/profile')?.headers['If-Match']).toBe('"3"');
  });
});
