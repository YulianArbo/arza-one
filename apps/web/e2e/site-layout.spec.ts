import type { Page } from '@playwright/test';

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

// El alto también cuenta: a 1536 × 730 el título se metía debajo del encabezado (01/2027).
const POSTER_SIZES = [
  [320, 568],
  [360, 640],
  [390, 844],
  [412, 915],
  [768, 1024],
  [1024, 768],
  [1280, 585],
  [1366, 641],
  [1440, 900],
  [1536, 730],
  [1920, 960],
] as const;

/** Medidas del afiche que se ve, en píxeles. Los espacios son negativos cuando algo se monta. */
function measurePoster(page: Page) {
  return page.locator('.site-slide[data-state="on"]').evaluate((slide) => {
    const box = (selector: string, root: ParentNode = document): DOMRect => {
      const element = root.querySelector(selector);
      if (!element) throw new Error(`No se encontró ${selector}`);
      return element.getBoundingClientRect();
    };
    const lines = (selector: string): DOMRect[] => {
      const range = document.createRange();
      range.selectNodeContents(slide.querySelector(selector) ?? slide);
      return [...range.getClientRects()];
    };
    const title = lines('h2');
    const buttons = [...slide.querySelectorAll('a')].map((link) => link.getBoundingClientRect());
    const photo = box('.site-slide-photo', slide);
    // Desde 900 px la foto va a la derecha con el borde inclinado: del 24 % arriba al 0 % abajo.
    const photoGap = (line: DOMRect): number =>
      innerWidth >= 900
        ? photo.left +
          0.24 * photo.width * (1 - (line.bottom - photo.top) / photo.height) -
          line.right
        : line.top - photo.bottom;
    const root = document.documentElement;
    return {
      titleSize: parseFloat(getComputedStyle(slide.querySelector('h2') ?? slide).fontSize),
      toHeader: Math.min(...title.map((line) => line.top)) - box('header').bottom,
      toControls:
        box('.site-poster-controls').top - Math.max(...buttons.map((button) => button.bottom)),
      toPhoto: Math.min(...[...title, ...lines('p'), ...buttons].map(photoGap)),
      belowFold: box('.site-posters').bottom - innerHeight,
      sideways: root.scrollWidth - root.clientWidth,
    };
  });
}

for (const [width, height] of POSTER_SIZES) {
  test(`a ${String(width)} × ${String(height)} el texto de los cuatro afiches cabe completo`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await mockSession(page, 'none');
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    for (const number of [1, 2, 3, 4]) {
      const dot = page.getByRole('button', { name: new RegExp(`^Afiche ${String(number)}:`, 'u') });
      await dot.click();
      await expect(dot).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.site-slide[data-state="on"] h2')).toHaveCSS('transform', 'none');
      // Al pulsar un control que no se alcanza a ver, la página baja: se mide desde arriba.
      await page.evaluate(() => {
        window.scrollTo(0, 0);
      });
      const poster = await measurePoster(page);
      const label = `afiche ${String(number)}`;
      expect.soft(poster.toHeader, `${label}: título y encabezado`).toBeGreaterThan(0);
      expect.soft(poster.toControls, `${label}: botones y controles`).toBeGreaterThan(0);
      expect.soft(poster.toPhoto, `${label}: texto y foto`).toBeGreaterThan(0);
      expect.soft(poster.sideways, `${label}: desplazamiento de lado`).toBeLessThanOrEqual(0);
      if (width >= 900) {
        expect.soft(poster.belowFold, `${label}: alto visible`).toBeLessThan(1);
      }
      if (width === 1536) {
        expect.soft(Math.round(poster.titleSize), `${label}: tamaño del título`).toBe(54);
        expect.soft(poster.toHeader, `${label}: aire sobre el título`).toBeGreaterThanOrEqual(100);
      }
    }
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
