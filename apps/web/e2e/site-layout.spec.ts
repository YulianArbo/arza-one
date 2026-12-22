import { mockSession } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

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

for (const theme of ['light', 'dark'] as const) {
  test(`«Nosotros» es accesible y no se desborda en modo ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await mockSession(page, 'none');
    await page.goto('/nosotros');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Misión' })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    for (const width of [320, 768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
}

test('el video se sirve y se abre al pedirlo', async ({ page }) => {
  await mockSession(page, 'none');
  await page.goto('/');
  for (const file of ['arza-one.mp4', 'arza-one.webm']) {
    expect((await page.request.head(`/site/${file}`)).status()).toBe(200);
  }
  await page.getByRole('button', { name: /Vea ARZA ONE/ }).click();
  await expect(page.locator('#video video')).toHaveAttribute('controls', '');
});

test('con movimiento reducido las islas se ven quietas y completas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockSession(page, 'none');
  await page.goto('/');
  const core = page.locator('.site-island-core');
  await expect(core).toHaveCSS('opacity', '1');
  await expect(core).toHaveCSS('animation-name', 'none');
});

test('YU se arrastra a otro lugar sin abrirse y abre junto a donde quedó', async ({ page }) => {
  await page.goto('/');
  const yu = page.getByRole('button', { name: 'Hablar con YU, el asistente' });
  const start = await yu.boundingBox();
  if (start === null) throw new Error('YU no está en la pantalla.');
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(120, 240, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Soy YU. ¿En qué le ayudo?' })).toBeHidden();
  const moved = await yu.boundingBox();
  expect(moved?.x).toBeLessThan(200);
  await yu.click();
  const chat = page.getByRole('dialog', { name: 'Soy YU. ¿En qué le ayudo?' });
  await expect(chat).toBeVisible();
  expect((await chat.boundingBox())?.x).toBeLessThan(200);
});

test('la banda de accesos corre, se detiene con su botón y queda quieta con movimiento reducido', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const track = page.getByRole('navigation', { name: 'Atajos' }).locator('.site-marquee-track');
  const state = (): Promise<string> =>
    track.evaluate((element) => {
      const style = getComputedStyle(element);
      return `${style.animationName} ${style.animationPlayState}`;
    });
  expect(await state()).toBe('site-marquee running');
  await page.getByRole('button', { name: 'Detener la banda de accesos' }).click();
  expect(await state()).toBe('site-marquee paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await state()).toBe('none running');
});

test('el video hablado trae subtítulos en español y en inglés', async ({ page }) => {
  await page.goto('/');
  for (const language of ['es', 'en']) {
    const response = await page.request.get(`/site/arza-one.${language}.vtt`);
    expect(response.ok()).toBe(true);
    expect(await response.text()).toMatch(/^WEBVTT/u);
  }
  await page.getByRole('button', { name: /Vea ARZA ONE con YU/u }).click();
  await expect(page.locator('video track')).toHaveCount(2);
});
