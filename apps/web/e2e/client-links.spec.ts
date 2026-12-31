import { mockApi, mockSession } from './support/api-mock';
import { E2E_WEB_URL } from './support/environment';
import { accessibilityViolations, checkOnPhone, expect, test, useTheme } from './support/fixtures';
import { PORTAL_API } from './support/portal-api';

// Páginas que el cliente abre desde un correo (31/12/2026): encabezado azul de la marca, sin menú, y
// «Volver al portal» solo si la persona llegó desde el portal. La accesibilidad de cotización, firma
// y encuesta se revisa en sus propias pruebas. Datos ficticios.

const TOKEN = 'E'.repeat(43);
/** La primera firma pendiente de `PORTAL_API`. */
const FIRST_SIGNATURE = '01999a00-0000-7000-8000-0000000fa101';
const COMPANY = { name: 'ARZA TECH S.A.S.', tax_id: '900000000-1' };

const CERTIFICATE = {
  code: 'CER-2026-0001',
  company: COMPANY,
  expires_at: '2099-01-06T15:00:00.000Z',
};

const SIGNED = {
  company: COMPANY,
  document: {
    code: 'CTR-2026-0001',
    title: 'Portal de clientes',
    kind: 'Contrato',
    sha256: 'b'.repeat(64),
  },
  signer: {
    name: 'Laura Gómez',
    id_number: 'CC 43000000',
    role: 'Por Comercializadora Andina S.A.S.',
    email_hint: 'la***@cliente.test',
  },
  state: 'signed',
  acceptance_text: 'He leído y acepto el contenido de este documento y lo firmo electrónicamente.',
  expires_at: '2099-11-15T04:59:59.999Z',
  signed_at: '2026-10-30T16:00:00.000Z',
  code_locked: false,
  signed_copy: false,
};

const API = {
  ...PORTAL_API,
  '/v1/public/hr/certificates/open': { body: CERTIFICATE },
  '/v1/public/signatures/open': { body: SIGNED },
};

for (const theme of ['light', 'dark'] as const) {
  test(`el certificado laboral lleva el encabezado azul en modo ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await mockApi(page, API);
    await page.goto(`/certificado-laboral#token=${TOKEN}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Certificado laboral CER-2026-0001',
    );
    const band = page.locator('.arza-band');
    await expect(band).toHaveCSS('background-color', 'rgb(0, 90, 254)');
    await expect(band).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByText('ARZA TECH S.A.S. · NIT 900000000-1')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await checkOnPhone(page);
  });
}

for (const path of ['/cotizacion', '/firmar', '/encuesta', '/certificado-laboral']) {
  test(`un enlace incompleto en ${path} deja solo el aviso`, async ({ page }) => {
    await mockApi(page, API);
    await page.goto(path);
    await expect(page.getByText(/El enlace no está completo/u)).toBeVisible();
    await expect(page.locator('.arza-band')).toHaveCount(0);
  });
}

test('al firmar desde el portal se puede volver; desde el correo, no', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, {
    ...API,
    [`/v1/portal/signatures/${FIRST_SIGNATURE}/link`]: {
      body: { url: `${E2E_WEB_URL}/firmar#token=${TOKEN}` },
    },
  });
  await page.goto(`/firmar#token=${TOKEN}`);
  await expect(page.getByText(/Usted firmó el/u)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver al portal' })).toHaveCount(0);
  await page.goto('/portal/por-aprobar');
  await page.getByRole('button', { name: 'Revisar y firmar' }).first().click();
  await expect(page).toHaveURL(/\/firmar$/);
  await page.getByRole('link', { name: 'Volver al portal' }).click();
  await expect(page).toHaveURL(/\/portal$/);
  await expect(page.getByText('Su espacio de cliente')).toBeVisible();
});
