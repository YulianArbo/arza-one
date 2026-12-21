import type { Page } from '@playwright/test';

import { MY_SPACE } from '../src/features/hr/hr-b36-fixtures';

import { INTERNAL_SESSION, apiError, fulfillJson, mockApi, mockSession } from './support/api-mock';
import { E2E_API_URL } from './support/environment';
import { accessibilityViolations, expect, test } from './support/fixtures';

// Pantallas de acceso (B08, numeral 16.7) con la API simulada. El recorrido contra la API real
// está en las pruebas de integración de apps/api (test/int/iam).

const TOKEN = 'a'.repeat(43);
const PASSWORD = 'mango biche con sal y limon';

/** Estado del segundo factor que muestra Mi perfil desde B09. */
const MFA = { required: true, enabled: true, confirmed_at: null, recovery_codes_remaining: 10 };

const ME = {
  ...INTERNAL_SESSION.user,
  last_login_at: '2026-10-09T20:15:00.000Z',
  password_changed_at: null,
  has_photo: false,
  account_number: 'U-0001',
};

/** Registra el cuerpo y las cabeceras de cada POST a la ruta dada y responde lo indicado. */
async function capturePost(page: Page, path: string, status: number, body: unknown = null) {
  const calls: { body: unknown; csrf: string | undefined }[] = [];
  await page.route(`${E2E_API_URL}${path}`, async (route) => {
    const request = route.request();
    if (request.method() !== 'POST') return route.fallback();
    calls.push({ body: request.postDataJSON(), csrf: request.headers()['x-csrf-token'] });
    if (status === 204) {
      return route.fulfill({
        status,
        headers: {
          'Access-Control-Allow-Origin': new URL(page.url()).origin,
          'Access-Control-Allow-Credentials': 'true',
        },
      });
    }
    return fulfillJson(route, status, body);
  });
  return calls;
}

test.describe('iniciar sesión', () => {
  test('sin sesión, la aplicación pide iniciar sesión y luego vuelve a donde iba', async ({
    page,
  }) => {
    await mockSession(page, 'none');
    await page.goto('/app/estado-del-sistema');
    await expect(page).toHaveURL(/\/iniciar-sesion\?volver=%2Fapp%2Festado-del-sistema$/);

    const login = await capturePost(page, '/v1/auth/login', 200, INTERNAL_SESSION);
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    await page.getByLabel('Correo electrónico').fill('ana@demo-uno.test');
    await page.getByLabel('Contraseña').fill(PASSWORD);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/app\/estado-del-sistema$/);
    expect(login[0]?.body).toEqual({ email: 'ana@demo-uno.test', password: PASSWORD });
  });

  test('con datos equivocados muestra el mensaje de la API', async ({ page }) => {
    await mockSession(page, 'none');
    const message = 'El correo o la contraseña no son correctos.';
    await capturePost(page, '/v1/auth/login', 401, apiError('INVALID_CREDENTIALS', message, 'c1'));
    await page.goto('/iniciar-sesion');
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    await page.getByLabel('Correo electrónico').fill('ana@demo-uno.test');
    await page.getByLabel('Contraseña').fill('equivocada');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText(message);
    await expect(page).toHaveURL(/\/iniciar-sesion$/);
  });
});

test.describe('enlaces del correo', () => {
  test('activar la cuenta quita la llave de la dirección y lleva a iniciar sesión', async ({
    page,
  }) => {
    await mockSession(page, 'none');
    const accept = await capturePost(page, '/v1/auth/invitation/accept', 204);
    await page.goto(`/activar-cuenta#token=${TOKEN}`);
    await expect(page.getByRole('button', { name: 'Activar cuenta' })).toBeEnabled();
    expect(new URL(page.url()).hash).toBe('');
    await page.getByLabel('Su nombre').fill('Ana Pérez');
    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Repita la contraseña').fill(PASSWORD);
    await page.getByRole('button', { name: 'Activar cuenta' }).click();
    await expect(page).toHaveURL(/\/iniciar-sesion\?motivo=cuenta-activada$/);
    await expect(page.getByText('Su cuenta quedó activa')).toBeVisible();
    expect(accept[0]?.body).toEqual({
      token: TOKEN,
      display_name: 'Ana Pérez',
      password: PASSWORD,
    });
  });

  test('recuperar la contraseña muestra el mismo mensaje siempre', async ({ page }) => {
    await mockSession(page, 'none');
    const message =
      'Si el correo corresponde a una cuenta activa, en unos minutos recibirá un enlace.';
    await capturePost(page, '/v1/auth/password/forgot', 202, { message });
    await page.goto('/iniciar-sesion');
    await page.getByRole('link', { name: '¿Olvidó su contraseña?' }).click();
    await expect(page.getByRole('button', { name: 'Enviar enlace' })).toBeEnabled();
    await page.getByLabel('Correo electrónico').fill('quien-sea@demo-uno.test');
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByText(message)).toBeVisible();
  });
});

test.describe('perfil y salida', () => {
  test('cambiar la contraseña envía el código antifalsificación y pide entrar de nuevo', async ({
    page,
  }) => {
    await mockApi(page, { '/v1/me': { body: ME }, '/v1/me/mfa': { body: MFA } });
    const change = await capturePost(page, '/v1/me/password', 204);
    await page.goto('/app/perfil');
    await expect(page.getByRole('main').getByText('ana@demo-uno.test')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cambiar contraseña' })).toBeEnabled();
    await page.getByLabel('Contraseña actual').fill(PASSWORD);
    await page.getByLabel('Contraseña nueva').fill('arepa de choclo con queso');
    await page.getByLabel('Repita la contraseña').fill('arepa de choclo con queso');
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
    await expect(page).toHaveURL(/\/iniciar-sesion\?motivo=contrasena-cambiada$/);
    expect(change[0]?.csrf).toBe(INTERNAL_SESSION.csrf_token);
  });

  test('cerrar sesión desde el menú del usuario', async ({ page }) => {
    const logout = await capturePost(page, '/v1/auth/logout', 204);
    await page.goto('/app');
    await page.getByRole('button', { name: 'Menú del usuario' }).click();
    await expect(page.getByRole('menu').getByText('Ana Pérez')).toBeVisible();
    await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/iniciar-sesion\?motivo=sesion-cerrada$/);
    expect(logout[0]?.csrf).toBe(INTERNAL_SESSION.csrf_token);
  });
});

function choiceCatalog(key: string, code: string, label: string) {
  return {
    body: {
      key,
      name: key,
      description: null,
      item_count: 1,
      items: [{ id: ME.id, code, label, sort_order: 0, is_active: true, version: 1 }],
    },
  };
}

// Reglamento interno de trabajo vigente y sin confirmar, para la tarjeta de «Mi perfil».
const WORK_RULES = {
  document: {
    id: '01999a00-0000-7000-8000-00000000d201',
    code: 'RIT-001',
    title: 'Reglamento interno de trabajo',
  },
  version: {
    id: '01999a00-0000-7000-8000-00000000d202',
    label: '00',
    published_at: '2026-12-20T15:00:00.000Z',
    pdf_ready: true,
  },
  acknowledged_at: null,
};

async function mockLaborProfile(page: Page): Promise<void> {
  await mockApi(page, {
    '/v1/me': { body: ME },
    '/v1/me/mfa': { body: MFA },
    '/v1/hr/me': { body: MY_SPACE },
    '/v1/hr/me/change-requests': { body: { data: [] } },
    '/v1/catalogs/identification_types': choiceCatalog('identification_types', 'CC', 'Cédula'),
    '/v1/catalogs/banks': choiceCatalog('banks', 'BANCOLOMBIA', 'Bancolombia'),
    '/v1/hr/me/certificates': { body: { data: [] } },
    '/v1/hr/me/file': {
      body: {
        data: [
          {
            item: 'resume',
            number: 3,
            section: 'identification',
            label: 'Hoja de vida',
            status: 'in_review',
            rejection_reason: null,
            version: 2,
            can_submit: true,
            own_support: true,
          },
        ],
      },
    },
    '/v1/hr/me/contact': {
      body: {
        version: 1,
        contact: {
          personal_email: 'demo@ejemplo.test',
          personal_phone: null,
          address: null,
          emergency_contact: null,
          relatives: [],
        },
      },
    },
    '/v1/hr/me/work-rules': { body: WORK_RULES },
    '/v1/hr/work-rules': { body: { document: WORK_RULES.document, version: 1 } },
  });
}

test('Mi perfil no tiene violaciones de accesibilidad', async ({ page, consoleErrors }) => {
  await mockLaborProfile(page);
  await page.goto('/app/perfil');
  await expect(page.getByRole('main').getByText('ana@demo-uno.test')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Cuenta y foto' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Información laboral' }).getByText('Banda 2'),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Seguridad y accesos' }).getByRole('link', {
      name: 'Ver sesiones activas',
    }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Preferencias', exact: true })).toBeVisible();
  await expect(page.getByLabel('Correo personal')).toHaveValue('demo@ejemplo.test');
  await expect(page.getByRole('button', { name: 'Cambiar soporte de Hoja de vida' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Confirmo que leí el reglamento RIT-001 versión 00' }),
  ).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.getByLabel('Dirección', { exact: true }).fill('Calle ficticia 20');
  await expect(page.getByLabel('Dirección', { exact: true })).toHaveValue('Calle ficticia 20');
  await page.getByRole('button', { name: 'Cambiar mi nombre', exact: true }).click();
  const change = page.getByRole('dialog', { name: 'Cambiar mi nombre' });
  await expect(change).toBeVisible();
  await expect(change.getByLabel('Nombres', { exact: true })).toBeVisible();
  await expect(change.getByLabel('Apellidos', { exact: true })).toBeVisible();
  await expect(
    change.getByLabel('Documento de identidad o soporte del cambio, en PDF'),
  ).toHaveAttribute('accept', 'application/pdf');
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  expect(consoleErrors).toEqual([]);
});

test('Mi perfil permite pedir un certificado con salario', async ({ page }) => {
  await mockLaborProfile(page);
  const filed = await capturePost(page, '/v1/hr/me/certificates', 201);
  await page.goto('/app/perfil');
  await page.getByRole('button', { name: 'Solicitar certificado', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Solicitar certificado laboral' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Tipo de certificado').selectOption('with');
  await dialog.getByRole('button', { name: 'Radicar solicitud' }).click();
  await expect.poll(() => filed[0]?.body).toEqual({ include_salary: true });
});

test('las pantallas de acceso no se indexan', async ({ page }) => {
  await mockSession(page, 'none');
  for (const path of ['/iniciar-sesion', '/activar-cuenta', '/recuperar-contrasena']) {
    const response = await page.goto(path);
    expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  }
});

// Comunicados del acceso (B36A): los de la pestaña elegida, uno a la vez, sin violaciones.
const ANNOUNCEMENTS = {
  staff: [
    {
      id: '01999a00-0000-7000-8000-0000000aa001',
      title: 'Mantenimiento del sábado',
      body: 'La plataforma estará en mantenimiento de 6 a 8 a. m.',
      link_url: null,
      has_image: false,
    },
    {
      id: '01999a00-0000-7000-8000-0000000aa002',
      title: 'Pausa activa',
      body: 'A las 3 p. m. hacemos la pausa activa.',
      link_url: null,
      has_image: false,
    },
  ],
  clients: [
    {
      id: '01999a00-0000-7000-8000-0000000aa003',
      title: 'Nuevo horario de soporte',
      body: 'Desde diciembre atendemos de 7 a. m. a 7 p. m.',
      link_url: null,
      has_image: false,
    },
  ],
};

async function serveAnnouncements(page: Page): Promise<void> {
  await page.route(`${E2E_API_URL}/v1/public/announcements?**`, async (route) => {
    const tab = new URL(route.request().url()).searchParams.get('audience');
    await fulfillJson(route, 200, {
      data: tab === 'clients' ? ANNOUNCEMENTS.clients : ANNOUNCEMENTS.staff,
    });
  });
}

test.describe('comunicados en el acceso', () => {
  test('cambian con la pestaña y se recorren con las flechas', async ({ page }) => {
    await mockSession(page, 'none');
    await serveAnnouncements(page);
    await page.goto('/iniciar-sesion');
    const panel = page.getByRole('region', { name: 'Comunicados' }).first();
    await expect(panel.getByRole('heading', { name: 'Mantenimiento del sábado' })).toBeVisible();
    await panel.getByRole('button', { name: 'Comunicado siguiente' }).click();
    await expect(panel.getByRole('heading', { name: 'Pausa activa' })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Portal de clientes' }).click();
    await expect(panel.getByRole('heading', { name: 'Nuevo horario de soporte' })).toBeVisible();
  });

  test('en celular van debajo del formulario, sin desbordar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockSession(page, 'none');
    await serveAnnouncements(page);
    await page.goto('/iniciar-sesion');
    await expect(page.getByRole('heading', { name: 'Mantenimiento del sábado' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});
