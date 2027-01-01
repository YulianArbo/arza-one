import type { Page } from '@playwright/test';

import {
  AREAS,
  COMPANY_TO_DO,
  DONE,
  DRAFT,
  DRAFT_DETAIL,
  HR_TRAINING,
  OPTIONS,
  PEOPLE,
  PUBLISHED,
  PUBLISHED_DETAIL,
  TO_DO,
  TO_DO_DETAIL,
} from '../src/features/internal-trainings/training-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, checkOnPhone, expect, test, useTheme } from './support/fixtures';
import { LABOR_PROFILE_API } from './support/profile-api';
import { WORK_RULES_API } from './support/work-rules-api';

// Capacitaciones internas (B53): las pantallas de quien las carga, de quien las recibe y de Talento
// Humano, con su accesibilidad en computador y en celular. Datos ficticios. Los accesos siguen
// ocultos: aquí se entra por la dirección.

const BASE = '/v1/hr/internal-trainings';
const MINE = '/v1/hr/me/internal-trainings';
const LOAD = '/app/mi-espacio/capacitaciones-internas';
const OWN = '/app/perfil/mis-capacitaciones';

const API: ApiRoutes = {
  [BASE]: { body: { data: [DRAFT, PUBLISHED] } },
  [`${BASE}/audience`]: { body: OPTIONS },
  [`${BASE}/people`]: { body: { data: PEOPLE } },
  [`${BASE}/areas`]: { body: { data: AREAS } },
  [`${BASE}/${DRAFT.id}`]: { body: DRAFT_DETAIL },
  [`${BASE}/${PUBLISHED.id}`]: { body: PUBLISHED_DETAIL },
  [MINE]: { body: { data: [TO_DO, COMPANY_TO_DO, DONE] } },
  [`${MINE}/${TO_DO.id}`]: { body: TO_DO_DETAIL },
  '/v1/hr/me/trainings': { body: { data: [HR_TRAINING] } },
  '/v1/hr/course-offers': { body: { data: [] } },
  '/v1/hr/course-enrollments': { body: { data: [] } },
  '/v1/hr/training-partners': { body: { data: [] } },
  '/v1/hr/board-posts': { body: { data: [] } },
};

/** Dirección, pestaña, fila que se abre y lo que debe verse. */
const SCREENS = [
  ['lo que cargó', LOAD, null, DRAFT.title, `Continuar borrador: ${DRAFT.title}`],
  ['por persona', LOAD, 'Por persona', 'Ana Prueba', 'Nota: 90 %'],
  ['por área', LOAD, 'Por área', null, '1 de 4 terminadas'],
  ['un borrador', `${LOAD}/${DRAFT.id}`, null, null, 'Aún no hay material.'],
  ['el seguimiento', `${LOAD}/${PUBLISHED.id}`, null, null, 'Recordar a quienes faltan'],
  ['por hacer', OWN, null, null, 'Plazo: 10/02/2099'],
  ['el historial', OWN, 'Mi historial', null, HR_TRAINING.title],
  ['una que recibe', `${OWN}/${TO_DO.id}`, null, null, 'Enlace, se abre en otra pestaña'],
  [
    'Talento Humano',
    '/app/talento-y-sst/bienestar-y-formacion?ver=capacitaciones',
    null,
    PUBLISHED.title,
    'Les llega a',
  ],
] as const;

async function open(page: Page, tab: string | null, row: string | null): Promise<void> {
  if (tab !== null) await page.getByRole('tab', { name: tab }).click();
  if (row !== null) await page.getByRole('button', { name: row, expanded: false }).click();
}

for (const theme of ['light', 'dark'] as const) {
  for (const [name, path, tab, row, ready] of SCREENS) {
    test(`${name} (${theme})`, async ({ page, consoleErrors }) => {
      await useTheme(page, theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await mockApi(page, API);
      await page.goto(path);
      await open(page, tab, row);
      await expect(
        page.getByText(ready, { exact: true }).or(page.getByLabel(ready, { exact: true })),
      ).toBeVisible();
      expect(await accessibilityViolations(page)).toEqual([]);
      await checkOnPhone(page);
      expect(consoleErrors).toEqual([]);
    });
  }

  test(`el formulario de cargar es accesible (${theme})`, async ({ page }) => {
    await useTheme(page, theme);
    await mockApi(page, API);
    await page.goto(LOAD);
    await page.getByRole('button', { name: 'Cargar capacitación' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('¿Para quién?').selectOption('people');
    await dialog.getByLabel('¿Cómo se hace?').selectOption('scheduled');
    await expect(dialog.getByLabel('Fecha de la sesión')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('en celular los botones de quien la recibe miden 44 px o más', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, API);
  await page.goto(`${OWN}/${TO_DO.id}`);
  const button = page.getByRole('button', { name: 'Abrir Guía de prueba' });
  await expect(button).toBeVisible();
  expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

test('los accesos siguen ocultos en Mi perfil', async ({ page }) => {
  await mockApi(page, { ...LABOR_PROFILE_API, ...WORK_RULES_API, ...API });
  await page.goto('/app/perfil');
  await expect(page.getByRole('link', { name: /Bienestar y formación/u })).toBeVisible();
  await expect(page.getByRole('link', { name: /Mis capacitaciones/u })).toHaveCount(0);
});
