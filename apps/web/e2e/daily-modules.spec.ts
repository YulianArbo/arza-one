import type {
  AiPrompt,
  AiRequestRow,
  AiUseCaseSetting,
  DisciplinaryMemo,
  TeamMember,
} from '@arza/contracts';
import type { Page } from '@playwright/test';

import { AI_ID, status } from '../src/features/assistant/assistant-fixtures';
import {
  LEAVE,
  MY_SPACE,
  NOVELTY,
  OVERTIME,
  REVIEW,
  TRAINING,
  disciplinaryCaseOf,
} from '../src/features/hr/hr-b36-fixtures';
import { AUDIT, INDICATOR } from '../src/features/quality/quality-b39-fixtures';
import { OPEN_ACTION } from '../src/features/quality/quality-fixtures';
import { MY_SST } from '../src/features/sst/sst-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';
import { LABOR_PROFILE_API } from './support/profile-api';
import { DEFINITION_ID, INSTANCE_ID, TASK_ID, WF_API } from './support/workflow-api';
import { WORK_RULES_API } from './support/work-rules-api';

// Los módulos de todos los días (29/12/2026): Inicio, Mis tareas, Mi espacio, Asistente y Mi
// perfil. Nada se desborda, la fila abierta conserva el contraste y las tablas que comparan son
// tablas en computador y filas en celular.

const list = (...data: readonly unknown[]): { body: unknown } => ({
  body: { data, next_cursor: null },
});

const PROMPT: AiPrompt = {
  id: AI_ID(2),
  use_case: 'doc_search',
  version: 2,
  body: 'Responda con viñetas y cite el código.',
  status: 'draft',
  created_by: { id: AI_ID(1), name: 'Paula Ficticia' },
  created_at: '2026-11-26T15:00:00.000Z',
  approved_by: null,
  approved_at: null,
};

const USE_CASE: AiUseCaseSetting = {
  use_case: 'doc_search',
  enabled: false,
  assessment_reference: null,
  assessment_approved_on: null,
  changed_by: null,
  changed_at: null,
  version: 0,
};

const USAGE: AiRequestRow = {
  id: AI_ID(5),
  created_at: '2026-11-26T15:30:00.000Z',
  user: { id: AI_ID(1), name: 'Paula Ficticia' },
  use_case: 'doc_search',
  provider: 'rehearsal',
  model: 'ensayo-local',
  prompt_version: 0,
  input_class: 'internal',
  input_chars: 1200,
  output_chars: 300,
  tokens_in: 300,
  tokens_out: 75,
  redactions: 2,
  outcome: 'answered',
  target: null,
  sources: [],
  review: null,
  reviewed_at: null,
};

const MEMO: DisciplinaryMemo = {
  id: AI_ID(7),
  code: 'MEM-2026-0001',
  employee: LEAVE.employee,
  subject: 'Uso del carné',
  body: 'Porte el carné dentro de las instalaciones.',
  issued_on: '2026-12-10',
  read_on: null,
  replied_on: null,
  reply: null,
  pdf_ready: true,
  version: 1,
};

const TEAM: TeamMember = {
  employee_id: AI_ID(8),
  name: 'Ana Prueba',
  position: { id: AI_ID(9), name: 'Analista' },
  vacation_available: '13.04',
};

const ROUTES: ApiRoutes = {
  ...LABOR_PROFILE_API,
  ...WORK_RULES_API,
  ...WF_API,
  '/v1/hr/me': { body: MY_SPACE },
  '/v1/hr/leave-types': list(),
  '/v1/hr/me/leave-requests': list(LEAVE),
  '/v1/hr/me/overtime': list(OVERTIME),
  '/v1/hr/me/performance-reviews': list(REVIEW),
  '/v1/hr/me/trainings': list(TRAINING),
  '/v1/hr/me/novelties': list(NOVELTY),
  '/v1/hr/me/tasks': list(),
  '/v1/hr/me/disciplinary-cases/read': list(disciplinaryCaseOf()),
  '/v1/hr/me/disciplinary-memos/read': list(MEMO),
  '/v1/hr/me/team': list(TEAM),
  '/v1/hr/me/team/leave-requests': list(LEAVE),
  '/v1/hr/me/team/overtime': list(OVERTIME),
  '/v1/hr/me/team/performance-reviews': list(REVIEW),
  '/v1/sst/me': { body: MY_SST },
  '/v1/qms/my/actions': list(OPEN_ACTION),
  '/v1/qms/my/audits': list(AUDIT),
  '/v1/qms/my/indicators': list(INDICATOR),
  '/v1/ai/status': { body: status() },
  '/v1/ai/use-cases': list(USE_CASE),
  '/v1/ai/prompts': {
    body: { data: [PROMPT], defaults: [{ use_case: 'doc_search', body: 'Responda la pregunta.' }] },
  },
  '/v1/ai/requests': list(USAGE),
};

/** Dirección y un texto que solo aparece cuando la pantalla ya tiene sus datos. */
const SCREENS = [
  ['/app', 'Compra de portátiles'],
  ['/app/mis-tareas', 'Compra de portátiles'],
  ['/app/mis-tareas/tablero', 'Compra de portátiles'],
  [`/app/mis-tareas/${TASK_ID}`, 'Datos de la tarea'],
  [`/app/mis-tareas/tramites/${INSTANCE_ID}`, 'Acciones del trámite'],
  ['/app/mi-espacio', 'Mis acciones de calidad'],
  ['/app/mi-espacio/equipo', 'Mi equipo directo'],
  ['/app/asistente/instrucciones', 'Versión 2'],
  ['/app/asistente/registro', 'Paula Ficticia'],
  ['/app/asistente/usos', 'Apagado'],
  ['/app/perfil', 'Hoja de vida'],
  ['/app/administracion/flujos', 'Solicitud de prueba'],
  [`/app/administracion/flujos/${DEFINITION_ID}`, 'Transiciones'],
] as const;

/** Abre la primera fila cerrada, si la hay, y revisa contraste, nombres y ancho. */
async function checkScreen(page: Page, path: string, ready: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('main').getByText(ready).first()).toBeVisible();
  const closed = page.locator('main li button[aria-expanded=false]');
  if ((await closed.count()) > 0) await closed.first().click();
  expect(await accessibilityViolations(page), path).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, path).toBeLessThanOrEqual(0);
}

for (const [width, theme] of [
  [390, 'dark'],
  [1440, 'light'],
] as const) {
  for (const [path, ready] of SCREENS) {
    test(`${path} a ${String(width)} px en modo ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await useTheme(page, theme);
      await mockApi(page, ROUTES);
      await checkScreen(page, path, ready);
    });
  }
}

const TABLES = [
  '/app/mis-tareas/tablero',
  `/app/mis-tareas/tramites/${INSTANCE_ID}`,
  '/app/asistente/registro',
  '/app/asistente/usos',
];

for (const path of TABLES) {
  test(`${path}: tabla en computador y filas en celular`, async ({ page }) => {
    await mockApi(page, ROUTES);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const table = page.getByRole('main').getByRole('table');
    await expect(table).toBeVisible();
    await page.setViewportSize({ width: 390, height: 900 });
    await expect(table).toHaveCount(0);
    await expect(page.locator('main li button[aria-expanded=false]').first()).toBeVisible();
  });
}
