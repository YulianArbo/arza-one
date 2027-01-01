import type { Page } from '@playwright/test';

import {
  COURSE,
  ENROLLED,
  MANAGED_POST,
  OFFER,
  OTHER_POSTS,
  OUTSIDE_COURSE,
  PARTNER,
  POST,
  REQUESTED,
  TO_REVIEW,
  WALK,
} from '../src/features/wellbeing/wellbeing-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, checkOnPhone, expect, test, useTheme } from './support/fixtures';
import { LABOR_PROFILE_API } from './support/profile-api';
import { WORK_RULES_API } from './support/work-rules-api';

// Bienestar y formación (B53): las pestañas del colaborador y las de Talento Humano, con su
// accesibilidad en computador y en celular. Datos ficticios.

const ME = '/v1/hr/me/wellbeing';

const OWN: ApiRoutes = {
  [`${ME}/board`]: { body: { data: [POST, ...OTHER_POSTS] } },
  [`${ME}/courses`]: { body: { data: [COURSE, OUTSIDE_COURSE] } },
  [`${ME}/enrollments`]: { body: { data: [ENROLLED] } },
  [`${ME}/activities`]: { body: { data: [{ ...WALK, joined: true }] } },
};

const ADMIN: ApiRoutes = {
  '/v1/hr/board-posts': { body: { data: [MANAGED_POST] } },
  '/v1/hr/course-offers': { body: { data: [OFFER] } },
  '/v1/hr/course-enrollments': { body: { data: [REQUESTED, TO_REVIEW] } },
  '/v1/hr/training-partners': { body: { data: [PARTNER] } },
};

/** Pestaña, la fila que se abre y lo que debe verse. */
const OWN_TABS = [
  ['Cartelera', null, 'Quedan 3 de 10'],
  ['Cursos', COURSE.title, 'Del 18/01/2027 al 12/02/2027'],
  ['Lo mío', ENROLLED.course.name, 'Motivo de Talento Humano:'],
] as const;

const ADMIN_TABS = [
  ['Cartelera', MANAGED_POST.title, 'FOR-2027-0001'],
  ['Cursos', OFFER.title, '3 de 5 tomados'],
  ['Inscripciones', REQUESTED.employee.name, 'Confirmar inscripción'],
  ['Entidades', PARTNER.party.name, 'Actualizar convenio'],
] as const;

async function openTab(page: Page, tab: string, row: string | null, ready: string): Promise<void> {
  await page.getByRole('tab', { name: tab }).click();
  if (row !== null) await page.getByRole('button', { name: row, expanded: false }).click();
  await expect(page.getByText(ready, { exact: true })).toBeVisible();
}

for (const theme of ['light', 'dark'] as const) {
  for (const [tab, row, ready] of OWN_TABS) {
    test(`el colaborador: ${tab} (${theme})`, async ({ page, consoleErrors }) => {
      await useTheme(page, theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await mockApi(page, OWN);
      await page.goto('/app/perfil/bienestar-y-formacion');
      await openTab(page, tab, row, ready);
      expect(await accessibilityViolations(page)).toEqual([]);
      await checkOnPhone(page);
      expect(consoleErrors).toEqual([]);
    });
  }

  for (const [tab, row, ready] of ADMIN_TABS) {
    test(`Talento Humano: ${tab} (${theme})`, async ({ page, consoleErrors }) => {
      await useTheme(page, theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await mockApi(page, ADMIN);
      await page.goto('/app/talento-y-sst/bienestar-y-formacion');
      await openTab(page, tab, row, ready);
      expect(await accessibilityViolations(page)).toEqual([]);
      await checkOnPhone(page);
      expect(consoleErrors).toEqual([]);
    });
  }

  test(`el formulario de publicar es accesible (${theme})`, async ({ page }) => {
    await useTheme(page, theme);
    await mockApi(page, ADMIN);
    await page.goto('/app/talento-y-sst/bienestar-y-formacion');
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Clase').selectOption('activity');
    await dialog.getByLabel('¿La gente se inscribe?').selectOption('yes');
    await expect(dialog.getByLabel('Lugar')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('el botón grande de Mi perfil lleva a Bienestar y formación', async ({ page }) => {
  await mockApi(page, { ...LABOR_PROFILE_API, ...WORK_RULES_API, ...OWN });
  await page.goto('/app/perfil');
  await page.getByRole('link', { name: /Bienestar y formación/u }).click();
  await expect(
    page.getByRole('heading', { name: 'Bienestar y formación', level: 1 }),
  ).toBeVisible();
});

test('un aviso abre directamente «Lo mío»', async ({ page }) => {
  await mockApi(page, OWN);
  await page.goto('/app/perfil/bienestar-y-formacion?ver=mio');
  await expect(page.getByRole('tab', { name: 'Lo mío' })).toHaveAttribute('aria-selected', 'true');
});

test('en celular los botones del colaborador miden 44 px o más', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, OWN);
  await page.goto('/app/perfil/bienestar-y-formacion');
  const join = page.getByRole('button', { name: `Asistiré a ${WALK.title}` });
  await expect(join).toBeVisible();
  expect((await join.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});
