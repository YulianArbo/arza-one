import type { Page } from '@playwright/test';

import {
  FAILED_ATTEMPT,
  OPEN_ATTEMPT,
  OWN_QUIZ,
  PASSED_ATTEMPT,
  PERSON_ATTEMPTS,
  QUESTIONS,
  REPORT,
} from '../src/features/internal-trainings/quiz-fixtures';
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
  TRAINING_ID,
} from '../src/features/internal-trainings/training-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, checkOnPhone, expect, test, useTheme } from './support/fixtures';
import { LABOR_PROFILE_API } from './support/profile-api';
import { WORK_RULES_API } from './support/work-rules-api';

// Capacitaciones internas (B53): las pantallas de quien las carga, de quien las recibe y de Talento
// Humano, con su cuestionario y su informe, y su accesibilidad en computador y en celular. Datos
// ficticios.

const BASE = '/v1/hr/internal-trainings';
const MINE = '/v1/hr/me/internal-trainings';
const LOAD = '/app/mi-espacio/capacitaciones-internas';
const OWN = '/app/perfil/mis-capacitaciones';
const ATTEMPTS = `${MINE}/${TO_DO.id}/attempts`;
const ANA = TRAINING_ID(1);
const [OPEN, PASSED, FAILED] = [TRAINING_ID(60), TRAINING_ID(61), TRAINING_ID(62)];

const API: ApiRoutes = {
  [BASE]: { body: { data: [DRAFT, PUBLISHED] } },
  [`${BASE}/audience`]: { body: OPTIONS },
  [`${BASE}/people`]: { body: { data: PEOPLE } },
  [`${BASE}/areas`]: { body: { data: AREAS } },
  [`${BASE}/${DRAFT.id}`]: { body: DRAFT_DETAIL },
  [`${BASE}/${PUBLISHED.id}`]: { body: PUBLISHED_DETAIL },
  [`${BASE}/${DRAFT.id}/questions`]: { body: { data: QUESTIONS } },
  [`${BASE}/${PUBLISHED.id}/questions`]: { body: { data: QUESTIONS } },
  [`${BASE}/${PUBLISHED.id}/people/${ANA}/attempts`]: { body: { data: PERSON_ATTEMPTS } },
  [`${BASE}/${PUBLISHED.id}/report`]: { body: REPORT },
  '/v1/reports/internal_training/downloads': { body: { total: 0, by_person: [], data: [] } },
  [MINE]: { body: { data: [TO_DO, COMPANY_TO_DO, DONE] } },
  [`${MINE}/${TO_DO.id}`]: { body: { ...TO_DO_DETAIL, quiz_ready: true } },
  [`${MINE}/${TO_DO.id}/quiz`]: { body: OWN_QUIZ },
  [`${ATTEMPTS}/${OPEN}`]: { body: { ...OPEN_ATTEMPT, seconds_left: 900 } },
  [`${ATTEMPTS}/${PASSED}`]: { body: PASSED_ATTEMPT },
  [`${ATTEMPTS}/${FAILED}`]: { body: FAILED_ATTEMPT },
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
  ['un borrador', `${LOAD}/${DRAFT.id}`, null, '¿Cada cuánto se cuadra', 'Editar la pregunta 1'],
  ['el seguimiento', `${LOAD}/${PUBLISHED.id}`, null, 'Ana Prueba', '3 de 5'],
  ['el informe', `${LOAD}/${PUBLISHED.id}/informe`, null, null, 'Provisional'],
  ['por hacer', OWN, null, null, 'Plazo: 10/02/2099'],
  ['el historial', OWN, 'Mi historial', null, HR_TRAINING.title],
  ['una que recibe', `${OWN}/${TO_DO.id}`, null, 'Intento 1', 'Ver respuestas: Intento 1'],
  [
    'responder',
    `${OWN}/${TO_DO.id}/intentos/${OPEN}`,
    null,
    null,
    'Lo que responde queda guardado.',
  ],
  ['el resultado', `${OWN}/${TO_DO.id}/intentos/${PASSED}`, null, null, 'Correcta, 1 punto'],
  ['sin aprobar', `${OWN}/${TO_DO.id}/intentos/${FAILED}`, null, null, 'Aún no aprueba'],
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

  test(`escribir una pregunta es accesible (${theme})`, async ({ page }) => {
    await useTheme(page, theme);
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page, API);
    await page.goto(`${LOAD}/${DRAFT.id}`);
    await page.getByRole('button', { name: 'Agregar pregunta' }).click();
    const dialog = page.getByRole('dialog');
    for (const kind of ['match', 'order', 'true_false', 'multiple']) {
      await dialog.getByLabel('Clase de pregunta').selectOption(kind);
      expect(await accessibilityViolations(page)).toEqual([]);
    }
    await dialog.getByRole('button', { name: 'Guardar pregunta' }).click();
    await expect(dialog.getByText('Son mínimo 2 opciones.').first()).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('en celular los botones de quien la recibe miden 44 px o más', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, API);
  await page.goto(`${OWN}/${TO_DO.id}`);
  for (const name of ['Abrir Guía de prueba', 'Responder cuestionario']) {
    const button = page.getByRole('button', { name });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});

test('responde con el teclado, envía y ve su nota', async ({ page }) => {
  const attempt = `${ATTEMPTS}/${OPEN}`;
  let current: unknown = OPEN_ATTEMPT;
  await mockApi(page, {
    ...API,
    [`${MINE}/${TO_DO.id}/attempts`]: { body: OPEN_ATTEMPT },
    [attempt]: () => ({ body: current }),
    [`${attempt}/actions/submit`]: () => {
      current = PASSED_ATTEMPT;
      return { body: current };
    },
  });
  await page.goto(`${OWN}/${TO_DO.id}`);
  await page.getByRole('button', { name: 'Responder cuestionario' }).click();
  await page.getByLabel('Cada mes').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByLabel('Cada día')).toBeChecked();
  await expect(page.getByText('Lo que responde queda guardado.')).toBeVisible();
  for (const question of ['¿Qué lleva un recibo?', 'La caja se cuadra', 'Relacione cada']) {
    await page.getByRole('button', { name: 'Siguiente' }).press('Enter');
    await expect(page.getByRole('heading', { name: question })).toBeFocused();
  }
  await page.getByRole('button', { name: 'Enviar respuestas' }).click();
  await expect(page.getByText(/Le falta responder 3 preguntas/u)).toBeVisible();
  await page.getByRole('button', { name: 'Sí, enviar' }).click();
  await expect(page.getByText('Aprobó el cuestionario')).toBeVisible();
});

test('Mi perfil lleva a Mis capacitaciones', async ({ page }) => {
  await mockApi(page, { ...LABOR_PROFILE_API, ...WORK_RULES_API, ...API });
  await page.goto('/app/perfil');
  await page.getByRole('link', { name: /Mis capacitaciones/u }).click();
  await expect(page).toHaveURL(new RegExp(`${OWN}$`, 'u'));
});
