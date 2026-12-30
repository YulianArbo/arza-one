import type { Page } from '@playwright/test';

import {
  FAULT,
  LEAVE,
  NOVELTY,
  OFFBOARDING,
  OPEN_PERIOD,
  OVERTIME,
  REVIEW,
  TRAINING,
  disciplinaryCaseOf,
} from '../src/features/hr/hr-b36-fixtures';
import { CANDIDATE, VACANCY, employeeDetail } from '../src/features/hr/hr-fixtures';
import {
  ACCIDENT,
  EXAM_SUMMARY,
  HAZARD,
  HOME,
  INVESTIGATING,
  PLAN_ITEM,
  PLANNED,
  PPE,
  STANDARD,
  UNSAFE,
} from '../src/features/sst/sst-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Listas de Talento y SST con filas que se abren (28/12/2026): nada se desborda, la fila abierta
// conserva el contraste y «Volver a» sigue a la vista.

const list = (...data: readonly unknown[]): { body: unknown } => ({ body: { data } });
const compliance = {
  total: 1,
  done: 0,
  due_to_date: 1,
  done_of_due: 0,
  year_percent: 0,
  to_date_percent: 0,
};
const year = Number(
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric' }).format(
    new Date(),
  ),
);
const CASE = disciplinaryCaseOf();

const ROUTES: ApiRoutes = {
  '/v1/hr/vacancies': list(VACANCY),
  '/v1/hr/candidates': list(CANDIDATE),
  '/v1/hr/employees': list(employeeDetail().employee),
  '/v1/hr/position-reviews': list(),
  '/v1/hr/leave-requests': list(LEAVE),
  '/v1/hr/overtime': list(OVERTIME),
  '/v1/hr/performance-reviews': list(REVIEW),
  '/v1/hr/trainings': list(TRAINING),
  '/v1/hr/disciplinary-faults': list(FAULT),
  '/v1/hr/disciplinary-cases': list(CASE),
  '/v1/hr/disciplinary-appeals': list(CASE),
  '/v1/hr/disciplinary-memos': list(),
  '/v1/hr/payroll-novelties': list(NOVELTY),
  '/v1/hr/payroll-novelties/periods': list(OPEN_PERIOD),
  [`/v1/hr/payroll-novelties/periods/${OPEN_PERIOD.period}`]: {
    body: { period: OPEN_PERIOD, data: [NOVELTY] },
  },
  '/v1/hr/payroll-novelties/concepts': list(),
  '/v1/hr/offboardings': list(OFFBOARDING),
  '/v1/sst/work-plan': { body: { year, compliance, data: [PLAN_ITEM] } },
  '/v1/sst/hazards': list(HAZARD),
  '/v1/sst/incidents': list(ACCIDENT, INVESTIGATING, PLANNED),
  '/v1/sst/unsafe-reports': list(UNSAFE),
  '/v1/sst/inspections': list(HOME),
  '/v1/sst/committee-members': list(),
  '/v1/sst/committee-minutes': list(),
  '/v1/sst/medical-exams': list(EXAM_SUMMARY),
  '/v1/sst/ppe-deliveries': list(PPE),
  '/v1/sst/position-ppe': list(),
  [`/v1/sst/standards-assessments/${String(year)}`]: {
    body: {
      year,
      score: { year, score: 8550, rating: 'acceptable', assessed: 1, total: 60 },
      data: [STANDARD],
    },
  },
};

const BASE = '/app/talento-y-sst';
const SCREENS = [
  '',
  '/ausencias',
  '/nomina',
  '/desempeno',
  '/disciplinarios',
  '/impugnaciones',
  '/retiros',
  '/sst/plan',
  '/sst/estandares',
  '/sst/peligros',
  '/sst/incidentes',
  '/sst/inspecciones',
  '/sst/salud',
];

/** Abre la primera fila de la pantalla y revisa contraste, nombres y ancho. */
async function checkScreen(page: Page, path: string): Promise<void> {
  await page.goto(BASE + path);
  const row = page.locator('main li button[aria-expanded=false]').first();
  await row.click();
  await expect(page.locator('main li button[aria-expanded=true]')).toHaveCount(1);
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
  for (const path of SCREENS) {
    test(`talento-y-sst${path} a ${String(width)} px en modo ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await useTheme(page, theme);
      await mockApi(page, ROUTES);
      await checkScreen(page, path);
    });
  }
}
