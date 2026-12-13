import { mockSession } from './support/api-mock';
import { expect, test } from './support/fixtures';

// Vitrina inmersiva (12/2026): ningún ancho deja desplazamiento lateral, ni siquiera por los halos
// de luz decorativos, y la pantalla de la plataforma sigue fija al recorrer los capítulos.

for (const width of [320, 390, 768, 1024, 1440] as const) {
  test(`a ${String(width)} px la vitrina no se desborda hacia los lados`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockSession(page, 'none');
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('la pantalla de la plataforma queda fija mientras se leen los capítulos', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockSession(page, 'none');
  await page.goto('/');
  const screen = page.locator('#plataforma .site-stage');
  const chapters = page.locator('#plataforma ol > li');
  await chapters.nth(1).scrollIntoViewIfNeeded();
  const first = await screen.boundingBox();
  await chapters.nth(3).scrollIntoViewIfNeeded();
  const later = await screen.boundingBox();
  expect(Math.abs((later?.y ?? 0) - (first?.y ?? 0))).toBeLessThan(2);
  await expect(chapters.nth(3)).toHaveAttribute('aria-current', 'step');
});
