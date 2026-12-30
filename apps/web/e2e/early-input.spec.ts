import type { Locator, Page } from '@playwright/test';

import { apiError, mockApi } from './support/api-mock';
import { expect, test } from './support/fixtures';

// Conexión lenta (29/12/2026): la página se dibuja antes de cargar su lógica. Lo escrito en ese
// momento se perdía, así que los campos de los formularios públicos esperan a estar listos.

const NOTICE = {
  id: '01999a00-0000-7000-8000-0000000b1101',
  title: 'Aviso de privacidad',
  body: 'Texto ficticio de prueba.',
  version_number: 3,
};

const FORMS = [
  { path: '/pqrsf', field: 'Nombre completo', text: 'Ana Pérez', send: 'Radicar' },
  { path: '/pqrsf/consulta', field: 'Radicado', text: 'PQRSF-2026-0007', send: 'Consultar' },
  {
    path: '/derechos-del-titular',
    field: 'Nombre completo',
    text: 'Laura Titular',
    send: 'Enviar la solicitud',
  },
  {
    path: '/derechos-del-titular/consulta',
    field: 'Código (PRV-…)',
    text: 'PRV-2026-0007',
    send: 'Consultar',
  },
  { path: '/verificar', field: 'Código de verificación', text: 'ABCD', send: 'Verificar' },
  { path: '/', field: 'Código de verificación', text: 'ABCD', send: 'Verificar' },
] as const;

/** Retiene los programas de la página hasta que se llame a lo que devuelve. */
async function holdScripts(page: Page): Promise<() => void> {
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

for (const { path, field, text, send } of FORMS) {
  test(`${path} no recibe texto antes de tiempo y conserva lo escrito`, async ({ page }) => {
    await mockApi(page, {
      '/v1/public/privacy-requests/notice': { body: { notice: NOTICE } },
    });
    const release = await holdScripts(page);
    await page.goto(path, { waitUntil: 'commit' });
    const input = page.getByLabel(field, { exact: true });
    await expect(input).toBeVisible();
    await expect(input).toBeDisabled();
    // Conserva su aspecto mientras espera.
    await expect(input).toHaveCSS('opacity', '1');

    release();
    await input.fill(text);
    const form = page.locator('form').filter({ has: input });
    await form.getByRole('button', { name: send }).click();
    await expect(
      form.getByRole('alert').or(form.locator('[aria-invalid=true]')).first(),
    ).toBeVisible();
    await expect(input).toHaveValue(text);
  });
}

// El acceso no bloquea sus campos, para no estorbar a los gestores de contraseñas: el formulario
// recoge lo que ya tengan cuando la página está lista.

/** Llena el campo sin avisarle a la página, como puede hacerlo un gestor de contraseñas. */
async function autofill(input: Locator, text: string): Promise<void> {
  await input.evaluate((element, value) => {
    (element as HTMLInputElement).value = value;
  }, text);
}

const EARLY = [
  { how: 'escrito', fill: (input: Locator, text: string) => input.fill(text) },
  { how: 'llenado por el navegador', fill: autofill },
] as const;

/** Lo que se envió a la API en la ruta dada. */
async function sentTo(page: Page, path: string, send: () => Promise<void>): Promise<unknown> {
  const sent = page.waitForRequest(
    (request) => request.method() === 'POST' && new URL(request.url()).pathname === path,
  );
  await send();
  return (await sent).postDataJSON() as unknown;
}

for (const { how, fill } of EARLY) {
  test(`iniciar sesión envía lo ${how} antes de cargar`, async ({ page }) => {
    await mockApi(page, {
      '/v1/auth/login': {
        status: 401,
        body: apiError('INVALID_CREDENTIALS', 'El correo o la contraseña no son correctos.', 'c1'),
      },
    });
    const release = await holdScripts(page);
    await page.goto('/iniciar-sesion', { waitUntil: 'commit' });
    const email = page.getByLabel('Correo electrónico');
    const password = page.getByLabel('Contraseña');
    await fill(email, 'ana@demo-uno.test');
    await fill(password, 'una frase propia');
    release();
    const body = await sentTo(page, '/v1/auth/login', () =>
      page.getByRole('button', { name: 'Iniciar sesión' }).click(),
    );
    expect(body).toEqual({ email: 'ana@demo-uno.test', password: 'una frase propia' });
    await expect(email).toHaveValue('ana@demo-uno.test');
  });

  test(`recuperar contraseña envía lo ${how} antes de cargar`, async ({ page }) => {
    await mockApi(page, {
      '/v1/auth/password/forgot': { status: 202, body: { message: 'Revise su correo.' } },
    });
    const release = await holdScripts(page);
    await page.goto('/recuperar-contrasena', { waitUntil: 'commit' });
    await fill(page.getByLabel('Correo electrónico'), 'ana@demo-uno.test');
    release();
    const body = await sentTo(page, '/v1/auth/password/forgot', () =>
      page.getByRole('button', { name: 'Enviar enlace' }).click(),
    );
    expect(body).toEqual({ email: 'ana@demo-uno.test' });
  });
}
