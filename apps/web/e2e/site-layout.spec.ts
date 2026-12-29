import { mockSession } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Vitrina «Retícula viva» (12/2026): ningún ancho deja desplazamiento lateral, el afiche de la
// plataforma y las reglas de cada país quedan fijos al bajar, y todo se puede detener.

for (const width of [320, 360, 390, 430, 768, 1024, 1440] as const) {
  test(`a ${String(width)} px la vitrina no se desborda hacia los lados`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockSession(page, 'none');
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = (): Promise<number> =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    expect(await overflow()).toBeLessThanOrEqual(0);
    // Con movimiento, lo que espera para entrar de lado tampoco puede salirse de la página.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await expect(page.locator('[data-pre]').first()).toBeAttached();
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

test('el afiche de la plataforma queda fijo mientras se leen los capítulos', async ({ page }) => {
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
    // Va sobre la franja azul, donde el analizador de contraste no alcanza a medir.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('color', 'rgb(255, 255, 255)');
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

test('con movimiento reducido el afiche se ve completo y no cambia solo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockSession(page, 'none');
  await page.goto('/');
  const heading = page.getByRole('heading', { level: 2, name: /^Cotice, contrate y firme/u });
  await expect(heading).toBeVisible();
  await expect(page.getByTestId('tiempo-del-afiche')).toHaveCSS('animation-name', 'none');
  const first = page.locator('.site-slide', { has: heading });
  await expect(first).not.toHaveAttribute('inert');
  await page.getByRole('button', { name: 'Afiche siguiente' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: /^Un documento firmado/u }),
  ).toBeInViewport({ ratio: 1 });
  await expect(first).toHaveAttribute('inert');
});

test('las reglas de cada país quedan fijas y avanzan de lado al bajar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await mockSession(page, 'none');
  await page.goto('/');
  const rules = page.locator('#paises');
  await expect(rules).toHaveAttribute('data-pinned', 'true');
  await rules.evaluate((section) => {
    window.scrollTo(0, (section as HTMLElement).offsetTop + section.clientHeight - innerHeight);
  });
  await expect(rules.getByText('4 de 4')).toBeAttached();
  await expect(rules.getByRole('link', { name: 'Verificar un documento' })).toBeInViewport();
});

test('en el celular YU no tapa los controles de los afiches ni la barra de accesos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockSession(page, 'none');
  await page.goto('/');
  const yu = page.getByRole('button', { name: 'Abrir el chat con YU' });
  const bottom = async (): Promise<number> => {
    const box = await yu.boundingBox();
    return (box?.y ?? 0) + (box?.height ?? 0);
  };
  const pause = await page.getByRole('button', { name: 'Pausar los afiches' }).boundingBox();
  expect(await bottom()).toBeLessThanOrEqual(pause?.y ?? 0);
  await page.evaluate(() => {
    document.getElementById('servicios')?.scrollIntoView();
  });
  const bar = page.getByRole('group', { name: 'Accesos rápidos' });
  await expect(bar).toBeVisible();
  expect(await bottom()).toBeLessThanOrEqual((await bar.boundingBox())?.y ?? 0);
});

test('la cinta de accesos corre, se detiene con su botón y queda quieta con movimiento reducido', async ({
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
  await page.getByRole('button', { name: 'Detener la cinta' }).click();
  expect(await state()).toBe('site-marquee paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await state()).toBe('none running');
});

test('el video hablado se sirve con subtítulos en español y en inglés', async ({ page }) => {
  for (const file of ['arza-one.mp4', 'arza-one.webm']) {
    expect((await page.request.head(`/site/${file}`)).status()).toBe(200);
  }
  for (const language of ['es', 'en']) {
    const response = await page.request.get(`/site/arza-one.${language}.vtt`);
    expect(response.ok()).toBe(true);
    expect(await response.text()).toMatch(/^WEBVTT/u);
  }
});
