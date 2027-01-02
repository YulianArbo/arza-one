import { mockApi, mockSession } from './support/api-mock';
import { accessibilityViolations, checkOnPhone, expect, test, useTheme } from './support/fixtures';
import {
  ACCEPTED_TERMS,
  PENDING_TERMS,
  PORTAL_API,
  PORTAL_PAGES,
  PORTAL_PROJECT,
  PORTAL_TICKET,
} from './support/portal-api';

const INVOICE = {
  id: '01999a00-0000-7000-8000-0000000fa801',
  code: 'FAC-2026-0001',
  status: 'partially_paid',
  issue_date: '2026-11-08',
  due_date: '2026-12-08',
  total: '1190000.00',
  fiscal_number: 'FE-001',
  fiscal_uuid: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
  fiscal_file_id: '01999a00-0000-7000-8000-0000000fa802',
  credit_notes: [
    {
      id: '01999a00-0000-7000-8000-0000000fa803',
      issue_date: '2026-11-09',
      amount: '200000.00',
      fiscal_number: 'NC-001',
      fiscal_uuid: null,
    },
  ],
};

// Portal del cliente (B22A y B30): cada sección carga sin violaciones de accesibilidad en claro y
// oscuro, el primer ingreso pide aceptar los términos, y en celular (390 px) nada se desborda.
// La API está simulada con datos ficticios.

for (const theme of ['light', 'dark'] as const) {
  test.describe(`portal sin violaciones en modo ${theme === 'light' ? 'claro' : 'oscuro'}`, () => {
    for (const { path, ready } of PORTAL_PAGES) {
      test(`${path} carga sin violaciones`, async ({ page, consoleErrors }) => {
        await useTheme(page, theme);
        await mockSession(page, 'portal');
        await mockApi(page, PORTAL_API);
        await page.goto(path);
        await expect(page.getByText(ready).first()).toBeVisible();
        expect(await accessibilityViolations(page)).toEqual([]);
        await checkOnPhone(page);
        expect(consoleErrors).toEqual([]);
      });
    }
  });
}

test('el menú lleva a cada sección, marca la actual y estrena su color', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto('/portal');
  const menu = page.getByRole('navigation', { name: 'Secciones del portal' });
  await expect(menu.getByRole('link')).toHaveCount(9);
  await expect(menu.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
  const support = menu.getByRole('link', { name: 'Soporte' });
  await support.click();
  await expect(page).toHaveURL(/\/portal\/soporte$/);
  await expect(support).toHaveAttribute('aria-current', 'page');
  await expect(support).toHaveCSS('color', 'rgb(255, 255, 255)');
  const trail = page.getByRole('navigation', { name: 'Ruta de navegación' });
  await expect(trail).toHaveText('Portal de clientesSoporte');
  await page.getByRole('link', { name: 'Volver al portal' }).click();
  await expect(page).toHaveURL(/\/portal$/);
});

test('la ruta de una ficha termina en su nombre y sus partes son enlaces', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto(`/portal/proyectos/${PORTAL_PROJECT}`);
  const trail = page.getByRole('navigation', { name: 'Ruta de navegación' });
  await expect(trail.getByText('Portal de autogestión para clientes')).toBeVisible();
  await trail.getByRole('link', { name: 'Proyectos' }).click();
  await expect(page).toHaveURL(/\/portal\/proyectos$/);
});

test('el usuario del cliente ve solo las secciones de su rol', async ({ page }) => {
  await mockSession(page, 'portal');
  const codes = ['portal.project.read', 'portal.ticket.read', 'portal.personal_data.manage'];
  await mockApi(page, {
    ...PORTAL_API,
    '/v1/me/permissions': {
      body: {
        roles: [
          {
            id: '01999a00-0000-7000-8000-00000000c090',
            code: 'CLIENTE_USUARIO',
            name: 'Usuario del cliente',
          },
        ],
        permissions: codes.map((code) => ({ code, scope: 'all' })),
      },
    },
  });
  await page.goto('/portal');
  const menu = page.getByRole('navigation', { name: 'Secciones del portal' });
  await expect(menu.getByRole('link')).toHaveText([
    'Inicio',
    'Proyectos',
    'Soporte',
    'Documentos',
    'Mis datos',
  ]);
});

test('el plano corre al cambiar de sección y no al abrir una ficha', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto('/portal');
  const main = page.getByRole('main');
  const menu = page.getByRole('navigation', { name: 'Secciones del portal' });
  await menu.getByRole('link', { name: 'Proyectos' }).click();
  await expect(main).toHaveAttribute('data-entering', 'module');
  await expect(main).not.toHaveAttribute('data-entering', 'module');
  await main.getByRole('link', { name: /Portal de autogestión para clientes/u }).click();
  await expect(page).toHaveURL(new RegExp(PORTAL_PROJECT, 'u'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(main).not.toHaveAttribute('data-entering', 'module');
});

for (const theme of ['light', 'dark'] as const) {
  test(`tarjeta llena, pestañas y entregable abierto en modo ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await mockSession(page, 'portal');
    await mockApi(page, PORTAL_API);
    await page.goto('/portal/proyectos');
    const card = page.getByRole('main').getByRole('link', { name: /Portal de autogestión/u });
    await card.hover();
    await expect(card).toHaveCSS('color', 'rgb(11, 37, 69)');
    expect(await accessibilityViolations(page)).toEqual([]);
    await card.click();
    await expect(page.getByRole('img', { name: 'Paso 2 de 4: En ejecución' })).toBeVisible();
    await expect(page.getByRole('img', { name: '0 de 1 hito cumplido' })).toBeVisible();
    await page.getByRole('tab', { name: 'Entregables' }).click();
    await page.getByRole('button', { name: /Módulo de facturas/u }).click();
    await expect(page.getByText(/En firma del cliente · responder antes del/u)).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await checkOnPhone(page);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`las pestañas de Soporte en modo ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await mockSession(page, 'portal');
    await mockApi(page, PORTAL_API);
    await page.goto('/portal/soporte');
    await page.getByRole('tab', { name: 'PQRSF' }).click();
    await expect(page.getByText('No ha radicado PQRSF')).toBeVisible();
    await page.getByRole('tab', { name: 'Ayuda' }).click();
    await expect(page.getByLabel('Buscar en la ayuda')).toBeVisible();
    await expect(page.getByRole('link', { name: /Cómo descargar su factura/u })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await checkOnPhone(page);
  });

  test(`la solicitud dice en qué va y un usuario se abre en modo ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await mockSession(page, 'portal');
    await mockApi(page, PORTAL_API);
    await page.goto(`/portal/soporte/${PORTAL_TICKET}`);
    await expect(page.getByRole('img', { name: /^Paso 3 de 5/u })).toBeVisible();
    await page.goto('/portal/usuarios');
    await page.getByRole('button', { name: /Luis Cliente/u }).click();
    await expect(page.getByRole('button', { name: 'Desactivar' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Proyectos que ve' })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await checkOnPhone(page);
  });
}

test('desactivar a una persona pide confirmación', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto('/portal/usuarios');
  await page.getByRole('button', { name: /Luis Cliente/u }).click();
  await page.getByRole('button', { name: 'Desactivar' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Desactivar a Luis Cliente' });
  await expect(dialog.getByRole('button', { name: 'Sí, desactivar' })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog.getByRole('button', { name: 'Sí, desactivar' })).toBeInViewport({ ratio: 1 });
  expect(await accessibilityViolations(page)).toEqual([]);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
});

test('del entregable se llega a «Por aprobar»', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto(`/portal/proyectos/${PORTAL_PROJECT}`);
  await page.getByRole('tab', { name: 'Entregables' }).click();
  await page.getByRole('button', { name: /Módulo de facturas/u }).click();
  await page.getByRole('link', { name: 'Abrir aprobaciones' }).click();
  await expect(page).toHaveURL(/\/portal\/por-aprobar$/);
});

test('una factura se abre con sus datos y sus dos descargas, y cabe en un celular', async ({
  page,
}) => {
  await mockSession(page, 'portal');
  await mockApi(page, { ...PORTAL_API, '/v1/portal/invoices': { body: { data: [INVOICE] } } });
  await page.goto('/portal/facturas');
  await page.getByRole('button', { name: /Factura FE-001/u }).click();
  await expect(page.getByText('FAC-2026-0001')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descargar factura: FE-001' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descargar nota crédito: NC-001' })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await checkOnPhone(page);
});

test('el encabezado y las ventanas llevan el color de la sección', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto('/portal/soporte');
  await expect(page.getByText('No abre el reporte mensual de ventas')).toBeVisible();
  await expect(page.locator('.arza-band')).toHaveCount(1);
  await expect(page.locator('.arza-band')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.getByRole('tab', { name: 'PQRSF' }).click();
  await page.getByRole('button', { name: 'Radicar PQRSF' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAttribute('data-module', 'portal-soporte');
  expect(await accessibilityViolations(page)).toEqual([]);
});

test('el primer ingreso pide aceptar los términos vigentes', async ({ page }) => {
  let terms: unknown = PENDING_TERMS;
  await mockSession(page, 'portal');
  await mockApi(page, {
    ...PORTAL_API,
    '/v1/portal/terms': () => ({ body: terms }),
    '/v1/portal/terms/acceptance': () => {
      terms = ACCEPTED_TERMS;
      return { status: 204, body: null };
    },
  });
  await page.goto('/portal');
  await expect(page.getByRole('heading', { name: 'Antes de empezar' })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.getByLabel(/Leí y acepto/u).check();
  // En azul: el verde es solo para aprobar (decisión del propietario, 31/12/2026).
  const accept = page.getByRole('button', { name: 'Aceptar y continuar' });
  await expect(accept).toHaveCSS('background-color', 'rgb(0, 90, 254)');
  await accept.click();
  await expect(page.getByText('Su espacio de cliente')).toBeVisible();
});

// Como en la aplicación interna (shell.spec.ts): la pantalla de carga ya salió con código 200, así
// que se comprueba la página clara y que no se indexe.
test('una sección que no existe muestra la página clara y no se indexa', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, PORTAL_API);
  await page.goto('/portal/otra');
  await expect(page.getByText('No encontramos esta página')).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
});

test.describe('portal en celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  for (const { path, ready } of PORTAL_PAGES) {
    test(`${path} cabe en 390 px sin desbordar`, async ({ page }) => {
      await mockSession(page, 'portal');
      await mockApi(page, PORTAL_API);
      await page.goto(path);
      await expect(page.getByText(ready).first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

for (const width of [390, 820]) {
  test(`«Volver» y el menú están a la vista a ${String(width)} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await mockSession(page, 'portal');
    await mockApi(page, PORTAL_API);
    for (const { path } of PORTAL_PAGES.slice(1)) {
      const label = path.endsWith(PORTAL_PROJECT)
        ? 'Volver a Proyectos'
        : path.endsWith(PORTAL_TICKET)
          ? 'Volver a Soporte'
          : 'Volver al portal';
      await page.goto(path);
      await expect(page.getByRole('link', { name: label })).toBeInViewport({ ratio: 1 });
    }
    if (width === 820) return;
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('link')).toHaveCount(9);
    expect(await accessibilityViolations(page)).toEqual([]);
    await panel.getByRole('link', { name: 'Documentos' }).click();
    await expect(page).toHaveURL(/\/portal\/documentos$/);
    await expect(panel).toBeHidden();
  });
}

test('la empresa cliente de la persona aparece arriba a la derecha (B22A)', async ({ page }) => {
  await mockSession(page, 'portal');
  await mockApi(page, {
    ...PORTAL_API,
    '/v1/me/company': {
      body: {
        company: {
          id: '01999a00-0000-7000-8000-0000000f0001',
          name: 'Demo Uno S.A.S.',
          has_logo: false,
        },
      },
    },
  });
  await page.goto('/portal');
  await expect(page.getByRole('banner').getByText('Demo Uno S.A.S.')).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});
