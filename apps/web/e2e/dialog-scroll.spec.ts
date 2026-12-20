import type { Locator, Page } from '@playwright/test';

import { mockApi } from './support/api-mock';
import { accessibilityViolations, expect, test } from './support/fixtures';

// Ventanas y menús más altos que la pantalla: se desplazan por dentro y nada queda cortado.

const SHORT_DESKTOP = { width: 1280, height: 600 };
const PHONE = { width: 390, height: 700 };

async function openNewsForm(page: Page): Promise<Locator> {
  await mockApi(page, { '/v1/site/entries': { body: { data: [] } } });
  await page.goto('/app/sitio-web/noticias');
  await page.getByRole('button', { name: 'Nueva noticia' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

for (const viewport of [SHORT_DESKTOP, PHONE]) {
  test.describe(`formulario largo en ${String(viewport.width)} × ${String(viewport.height)}`, () => {
    test.use({ viewport });

    test('se ve completo al desplazarlo y se puede cerrar', async ({ page }) => {
      const dialog = await openNewsForm(page);
      const box = await dialog.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(viewport.height);

      const heading = dialog.getByRole('heading').first();
      const submit = dialog.locator('button[type=submit]');
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(submit).not.toBeInViewport();

      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      await page.mouse.wheel(0, 3000);
      await expect(submit).toBeInViewport({ ratio: 1 });
      expect(await accessibilityViolations(page)).toEqual([]);

      const close = dialog.getByRole('button', { name: 'Cerrar' });
      await expect(close).toBeInViewport({ ratio: 1 });
      await close.click();
      await expect(dialog).toBeHidden();
    });
  });
}

test.describe('menú de la barra superior en una pantalla muy baja', () => {
  test.use({ viewport: { width: 1280, height: 180 } });

  test('cabe en la pantalla y llega hasta la última opción', async ({ page }) => {
    await mockApi(page, { '/v1/site/entries': { body: { data: [] } } });
    await page.goto('/app/sitio-web/noticias');
    await page.locator('header [aria-haspopup=menu]').last().click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(180);
    await page.keyboard.press('End');
    await expect(menu.getByRole('menuitem').last()).toBeInViewport({ ratio: 1 });
  });
});
