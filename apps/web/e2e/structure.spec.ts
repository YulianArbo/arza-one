import { mockApi, mockHealthyApi } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Marco y piezas del estilo «Franja» (28/12/2026): color del módulo, «Volver a», ventanas y filas.

for (const width of [390, 1440]) {
  test(`«Volver a» está a la vista a ${String(width)} px y nada se desborda`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await mockHealthyApi(page);
    for (const [path, label] of [
      ['/app/compras/solicitudes', 'Volver a Compras'],
      ['/app/perfil/sesiones', 'Volver a Mi perfil'],
      ['/app/avisos', 'Volver a Inicio'],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('link', { name: label })).toBeInViewport({ ratio: 1 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`las piezas llenas conservan el contraste en modo ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await mockHealthyApi(page);
    await page.goto('/app/sistema-de-diseno');
    const row = page.getByRole('button', { name: /EJ-001/u });
    await row.press('Enter');
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    await expect(row).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByText('Sin registrar')).toBeVisible();
    await page.getByRole('link', { name: /Emitir la orden/u }).hover();
    expect(await accessibilityViolations(page)).toEqual([]);
    await page.getByRole('tab', { name: 'Filas' }).press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Avance (faltan 2)' })).toBeFocused();
    await expect(page.getByRole('img', { name: 'Paso 2 de 4: En revisión' })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('el encabezado de la ventana lleva el color del módulo y no se mueve', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await mockApi(page, { '/v1/site/entries': { body: { data: [] } } });
  await page.goto('/app/sitio-web/noticias');
  await page.getByRole('button', { name: 'Nueva noticia' }).first().click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByRole('heading', { name: 'Nueva noticia' });
  await expect(title).toHaveCSS('background-color', 'rgb(56, 182, 255)');
  const before = await title.boundingBox();
  await dialog.locator('button[type=submit]').scrollIntoViewIfNeeded();
  await expect(title).toBeInViewport({ ratio: 1 });
  expect((await title.boundingBox())?.y).toBe(before?.y);
});

test('el plano azul noche corre al entrar a un módulo y no entre sus pantallas', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await mockHealthyApi(page);
  await page.goto('/app/compras');
  const main = page.getByRole('main');
  await expect(main).not.toHaveAttribute('data-entering', 'module');
  const menu = page.getByRole('navigation', { name: 'Menú principal' });
  await menu.getByRole('link', { name: 'Solicitudes' }).click();
  await expect(page).toHaveURL(/\/solicitudes$/u);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(main).not.toHaveAttribute('data-entering', 'module');
  await menu.getByRole('link', { name: 'Finanzas', exact: true }).click();
  await expect(main).toHaveAttribute('data-entering', 'module');
  await expect(main).not.toHaveAttribute('data-entering', 'module');
});
