import type { Page } from '@playwright/test';

import {
  AVOID,
  BREAK_ID,
  DONE,
  DRAFT,
  FOLLOW_UP,
  PROGRAM,
  RECORD,
  SHOULDERS,
  STANDING,
  SUMMARY,
  TYPES,
  myDay,
  openBreak,
} from '../src/features/breaks/break-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, checkOnPhone, expect, test, useTheme } from './support/fixtures';
import { LABOR_PROFILE_API } from './support/profile-api';
import { WORK_RULES_API } from './support/work-rules-api';

// Pausas activas (B53): la pausa guiada del colaborador y la administración de SST, con su
// accesibilidad en computador y en celular. Datos ficticios.

const OWN: ApiRoutes = {
  '/v1/sst/me/breaks': { body: myDay({ routine: STANDING }) },
  '/v1/sst/me/breaks/materials': { body: { data: [SHOULDERS, STANDING] } },
  '/v1/sst/me/breaks/adjustment': {
    body: { data: { avoid: ['CUELLO'], routine: null, attended: false } },
  },
  '/v1/catalogs/sst_break_avoid': { body: AVOID },
};

const ADMIN: ApiRoutes = {
  '/v1/sst/breaks': { body: { data: [RECORD] } },
  '/v1/sst/breaks/summary': { body: SUMMARY },
  '/v1/sst/breaks/follow-up': { body: FOLLOW_UP },
  '/v1/sst/breaks/programs': { body: { data: [PROGRAM] } },
  '/v1/sst/breaks/materials': { body: { data: [DRAFT] } },
  '/v1/sst/breaks/adjustments/read': {
    body: {
      data: [
        {
          id: BREAK_ID(53),
          employee: RECORD.employee,
          requested_at: DONE.started_at,
          avoid: [{ code: 'CUELLO', label: 'Mover el cuello' }],
          routine: null,
          attended: false,
          version: 1,
        },
      ],
    },
  },
  '/v1/catalogs/sst_break_types': { body: TYPES },
};

async function openOwn(page: Page, routes: ApiRoutes = {}): Promise<void> {
  await mockApi(page, { ...OWN, ...routes });
  await page.goto('/app/perfil/pausas-activas');
  await expect(page.getByRole('heading', { name: 'Pausas activas', level: 1 })).toBeVisible();
}

test('«Para usted» es lo primero de Mi perfil y lleva a las pausas', async ({
  page,
  consoleErrors,
}) => {
  await mockApi(page, { ...LABOR_PROFILE_API, ...WORK_RULES_API });
  await page.goto('/app/perfil');
  const link = page.getByRole('link', { name: /Pausas activas.*Lleva 1 de 2 hoy/u });
  await expect(link).toHaveAttribute('href', '/app/perfil/pausas-activas');
  await expect(page.locator('main h2').first()).toHaveText('Para usted');
  expect(await accessibilityViolations(page)).toEqual([]);
  await checkOnPhone(page);
  expect(consoleErrors).toEqual([]);
});

const TABS = [
  ['Control', '34 de 40 pausas'],
  ['Material', 'Crear material'],
  ['Programa', 'Cambiar programa'],
  ['Ajustes pedidos', 'Por atender'],
] as const;

for (const theme of ['light', 'dark'] as const) {
  test(`las pausas propias son accesibles en computador y celular (${theme})`, async ({
    page,
    consoleErrors,
  }) => {
    await useTheme(page, theme);
    await openOwn(page);
    await expect(page.getByText('Lleva 1 de 2 pausas')).toBeVisible();
    await expect(page.getByText('Prefiere evitar: Mover el cuello.')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await checkOnPhone(page);
    expect(consoleErrors).toEqual([]);
  });

  test(`la pausa en curso cabe en una pantalla de celular (${theme})`, async ({ page }) => {
    await useTheme(page, theme);
    await page.setViewportSize({ width: 390, height: 844 });
    await openOwn(page, { '/v1/sst/me/breaks': { body: myDay({ open: openBreak(20) }) } });
    await expect(page.getByRole('timer')).toHaveText(/^4:\d\d$/u);
    const finish = page.getByRole('button', { name: 'Terminar pausa' });
    const run = page.getByRole('region', { name: 'Pausa en curso' });
    await run.evaluate((element) => {
      element.scrollIntoView({ block: 'start' });
    });
    await expect(finish).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('Si siente dolor o mareo, deténgase y avise.')).toBeInViewport();
    for (const button of await run.getByRole('button').all()) {
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  for (const [tab, ready] of TABS) {
    test(`SST administra las pausas: ${tab} (${theme})`, async ({ page, consoleErrors }) => {
      await useTheme(page, theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await mockApi(page, ADMIN);
      await page.goto('/app/talento-y-sst/sst/pausas-activas');
      await page.getByRole('tab', { name: tab }).click();
      await expect(page.getByText(ready, { exact: true })).toBeVisible();
      expect(await accessibilityViolations(page)).toEqual([]);
      await checkOnPhone(page);
      expect(consoleErrors).toEqual([]);
    });
  }
}

async function figureAnimations(page: Page): Promise<number> {
  return page
    .locator('.arza-figure')
    .first()
    .evaluate((figure) => figure.getAnimations({ subtree: true }).length);
}

test('la figura se mueve solo mientras la pausa corre', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const open = openBreak(20);
  await openOwn(page, { '/v1/sst/me/breaks': { body: myDay({ open }) } });
  await expect(page.getByRole('timer')).toBeVisible();
  expect(await figureAnimations(page)).toBeGreaterThan(0);
  const paused = { ...open, paused_at: new Date().toISOString() };
  await openOwn(page, { '/v1/sst/me/breaks': { body: myDay({ open: paused }) } });
  await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible();
  expect(await figureAnimations(page)).toBe(0);
});

test('con movimiento reducido la figura queda quieta', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openOwn(page, { '/v1/sst/me/breaks': { body: myDay({ open: openBreak(20) }) } });
  await expect(page.getByRole('timer')).toBeVisible();
  expect(await figureAnimations(page)).toBe(0);
});
