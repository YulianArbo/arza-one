import type { Page } from '@playwright/test';

import { mockApi, mockSession } from './support/api-mock';
import { askCookies, expect, test } from './support/fixtures';

// Ajuste de la vitrina (12/2026): menú compacto, sección actual, línea de avance, anclajes que no
// quedan tapados, servicio elegido al cotizar y apariencia con las cookies revocadas.

const CONSENT = {
  '/v1/public/cookie-consent': { status: 201, body: { decided_at: '2026-11-22T15:00:00.000Z' } },
};

/** Distancia entre el borde inferior del encabezado fijo y el título de la sección. */
async function gapBelowHeader(page: Page, heading: string): Promise<number> {
  const header = await page.getByRole('banner').boundingBox();
  const title = await page.getByRole('heading', { name: heading, level: 2 }).boundingBox();
  return (title?.y ?? 0) - ((header?.y ?? 0) + (header?.height ?? 0));
}

for (const width of [320, 390] as const) {
  test(`a ${String(width)} px el menú compacto abre, lleva a la sección y no hay desborde`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await mockSession(page, 'none');
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const trigger = page.getByRole('button', { name: 'Menú' });
    await trigger.click();
    const menu = page.getByRole('dialog', { name: 'Menú' });
    await expect(menu.getByRole('group', { name: 'Apariencia' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await menu.getByRole('link', { name: 'Atención' }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/#atencion$/);
    await expect.poll(() => gapBelowHeader(page, '¿Qué necesita hacer hoy?')).toBeGreaterThan(0);
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }),
    ).toBeVisible();
  });
}

test('un enlace directo con ancla y Atrás/Adelante dejan el título a la vista', async ({
  page,
}) => {
  await mockSession(page, 'none');
  await page.goto('/#servicios');
  await expect
    .poll(() => gapBelowHeader(page, 'Servicios de ARZA TECH para su empresa'))
    .toBeGreaterThan(0);
  await page
    .getByRole('navigation', { name: 'Secciones del sitio' })
    .getByRole('link', { name: 'Recursos' })
    .click();
  await expect(page).toHaveURL(/#recursos$/);
  await page.goBack();
  await expect(page).toHaveURL(/#servicios$/);
  await expect
    .poll(() => gapBelowHeader(page, 'Servicios de ARZA TECH para su empresa'))
    .toBeGreaterThan(-1);
  await page.goForward();
  await expect(page).toHaveURL(/#recursos$/);
});

test('la línea de avance crece al bajar, baja al subir y la sección actual se anuncia', async ({
  page,
}) => {
  await mockSession(page, 'none');
  await page.goto('/');
  const line = page.getByTestId('avance-de-lectura');
  const progress = (): Promise<number> =>
    line.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).a);
  await expect.poll(progress).toBeLessThan(0.05);
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect.poll(progress).toBeGreaterThan(0.95);
  await page.evaluate(() => {
    document.getElementById('servicios')?.scrollIntoView();
  });
  await expect.poll(progress).toBeLessThan(0.9);
  const nav = page.getByRole('navigation', { name: 'Secciones del sitio' });
  await expect(nav.getByRole('link', { name: 'Servicios' })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await expect(nav.getByRole('link', { name: 'Plataforma' })).not.toHaveAttribute('aria-current');
});

test('«Cotizar» de un servicio abre la cotización con ese servicio elegido', async ({ page }) => {
  await mockSession(page, 'none');
  await mockApi(page, {
    '/v1/public/forms/notice': {
      body: {
        available: true,
        notice: {
          id: '01999a00-0000-7000-8000-00000000f043',
          title: 'Autorización de contactos',
          body: 'Texto de prueba del aviso de autorización.',
          version_number: 1,
          purposes: ['COMMERCIAL'],
        },
      },
    },
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Cotizar Infraestructura cloud' }).click();
  await expect(page).toHaveURL(/\?servicio=cloud#cotizar$/);
  await expect(page.getByLabel('Servicio que le interesa')).toHaveValue('cloud');
  await expect(page.locator('#cotizar').getByRole('checkbox')).not.toBeChecked();
});

test('en otra página pública el menú lleva a las secciones del inicio', async ({ page }) => {
  await mockSession(page, 'none');
  await page.goto('/noticias');
  const nav = page.getByRole('navigation', { name: 'Secciones del sitio' });
  await expect(nav.getByRole('link', { name: 'Plataforma' })).toHaveAttribute(
    'href',
    '/#plataforma',
  );
  await expect(page.getByTestId('avance-de-lectura')).toHaveCount(0);
  await nav.getByRole('link', { name: 'Atención' }).click();
  await expect(page).toHaveURL(/\/#atencion$/);
  await expect(page.getByRole('heading', { name: '¿Qué necesita hacer hoy?' })).toBeVisible();
});

test('al revocar las preferencias se olvida la apariencia elegida', async ({ page, context }) => {
  await askCookies(page);
  await mockSession(page, 'none');
  await mockApi(page, CONSENT);
  await page.goto('/');
  await page.getByRole('button', { name: 'Aceptar todas' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Oscuro' }).click();
  await expect
    .poll(async () => (await context.cookies()).map((c) => c.name))
    .toContain('arza_theme');
  await page.getByRole('button', { name: 'Preferencias de cookies' }).click();
  await page.locator('#cookies-preferences').uncheck();
  await page.getByRole('button', { name: 'Guardar mis preferencias' }).click();
  await expect
    .poll(async () => (await context.cookies()).map((c) => c.name))
    .not.toContain('arza_theme');
  await expect(page.locator('html')).toHaveClass('dark');
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass('dark');
});

test('«Volver arriba» funciona con el teclado', async ({ page }) => {
  await mockSession(page, 'none');
  await page.goto('/');
  const top = page.getByRole('link', { name: 'Volver arriba' });
  await top.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#inicio$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
});
