import { mockHealthyApi } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Botón «Franja» (28/12/2026) con movimiento: las demás pruebas corren con movimiento reducido.

for (const theme of ['light', 'dark'] as const) {
  test(`el barrido llena el botón y la ventana conserva su estilo en modo ${theme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await useTheme(page, theme);
    await mockHealthyApi(page);
    await page.goto('/app/sistema-de-diseno');

    const button = page.getByRole('button', { name: 'Guardar borrador' });
    await button.hover();
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(button).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -2)');

    await page.getByRole('button', { name: 'Anular registro' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toHaveAttribute('data-module', 'sistema-de-diseno');
    const confirm = dialog.getByRole('button', { name: 'Anular registro' });
    await expect(confirm).toHaveCSS('background-color', 'rgb(200, 30, 44)');
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('con movimiento reducido el botón cambia de color sin moverse', async ({ page }) => {
  await mockHealthyApi(page);
  await page.goto('/app/sistema-de-diseno');
  const button = page.getByRole('button', { name: 'Guardar borrador' });
  await button.hover();
  await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(button).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
});

test('los botones caben a 390 px sin desborde', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockHealthyApi(page);
  await page.goto('/app/sistema-de-diseno');
  await expect(page.getByRole('region', { name: 'Color de cada módulo' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
