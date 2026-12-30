import type { ContextItem, Lesson, Stakeholder } from '@arza/contracts';
import type { Page } from '@playwright/test';

import {
  ASSET,
  EVALUATED,
  IDEA,
  INN_ID,
  ITEM,
  OTHER,
  SOFTWARE,
} from '../src/features/innovation/innovation-fixtures';
import {
  AUTOMATIC,
  IN_PROGRESS,
  INDICATOR,
  MEASUREMENTS,
  MINOR,
  OPPORTUNITY,
  PROGRAM,
  REPORTED,
  REVIEW,
  REVIEW_SUMMARY,
} from '../src/features/quality/quality-b39-fixtures';
import {
  ANA,
  ANALYZING,
  DETAIL,
  DETECTED,
  EXECUTED_ACTION,
  OPEN_ACTION,
  ORG_PROCESS,
  PROCESSES,
  QMS_ID,
  RISK,
  VERIFIED,
} from '../src/features/quality/quality-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Calidad, Innovación y Sitio web con el estilo «Franja» (29/12/2026): nada se desborda, la fila
// abierta y las pestañas conservan el contraste y «Volver a» sigue a la vista. Datos ficticios.

const list = (...data: readonly unknown[]): { body: unknown } => ({
  body: { data, next_cursor: null },
});

const FACTOR: ContextItem = {
  id: QMS_ID(70),
  kind: 'threat',
  pestel_factor: 'economic',
  description: 'Alza del dólar',
  impact: 'medium',
  year: 2026,
  version: 1,
};

const CLIENTS: Stakeholder = {
  id: QMS_ID(71),
  name: 'Clientes',
  stakeholder_type: 'external',
  needs: 'Soporte oportuno',
  expectations: 'Respuesta en 24 horas',
  monitoring: 'Encuesta trimestral',
  version: 1,
};

const LESSON: Lesson = {
  id: QMS_ID(72),
  title: 'Revisar las facturas antes de enviarlas',
  context: 'Se envió una factura con error.',
  lesson: 'Una segunda persona revisa.',
  process: { id: ORG_PROCESS.id, name: 'SAC · Servicio al Cliente' },
  nonconformity: { id: DETECTED.id, code: DETECTED.code },
  recorded_by: ANA,
  recorded_on: '2026-11-20',
  version: 1,
};

const FINDING = {
  id: INN_ID(60),
  topic: 'Firma electrónica',
  source: 'Boletín',
  finding: 'Nuevos requisitos.',
  relevance: 'low',
  observed_on: '2026-11-01',
  recorded_by: OTHER,
  version: 1,
};

const RIVAL = {
  id: INN_ID(61),
  name: 'Competidor S.A.S.',
  segment: 'ERP',
  website: 'https://competidor.example',
  strengths: 'Precio',
  weaknesses: 'Soporte',
  updated_on: '2026-11-02',
  version: 2,
};

const SITE_TEXT = {
  id: INN_ID(70),
  key: 'cookie_policy',
  version_number: 1,
  title: 'Política de cookies',
  body: 'Texto ficticio de la política.',
  status: 'draft',
  effective_from: null,
  drafted_by: OTHER,
  approved_by: null,
  approved_at: null,
  concept_file_id: null,
  version: 1,
};

const PAGE = {
  id: INN_ID(71),
  slug: 'nosotros',
  title: 'Nosotros',
  summary: 'Quiénes somos',
  body: 'Somos una empresa ficticia.',
  status: 'published',
  published_at: '2026-11-22T15:00:00.000Z',
  updated_by: OTHER,
  version: 2,
};

const SUBMISSION = {
  id: INN_ID(72),
  code: 'FRM-2026-0001',
  form_key: 'quote',
  name: 'Ana Ficticia',
  email: 'ana@ejemplo.test',
  phone: null,
  company: 'Empresa ficticia',
  detail: 'Migrar a la nube.',
  service: 'cloud',
  timeframe: 'now',
  received_at: '2026-11-22T15:00:00.000Z',
  notice_version: 3,
  lead: { id: INN_ID(73), code: 'LEA-2026-0004' },
  ack_sent_at: null,
};

const ROUTES: ApiRoutes = {
  '/v1/org-units': list(ORG_PROCESS),
  '/v1/qms/people': list(ANA),
  '/v1/qms/my/nonconformities': list(DETECTED),
  '/v1/qms/nonconformities': list(DETECTED, ANALYZING, VERIFIED),
  [`/v1/qms/nonconformities/${DETECTED.id}`]: { body: DETAIL },
  '/v1/qms/actions': list(OPEN_ACTION, EXECUTED_ACTION),
  '/v1/qms/risks': list(RISK),
  '/v1/qms/processes': list(...PROCESSES),
  '/v1/qms/context': list(FACTOR),
  '/v1/qms/stakeholders': list(CLIENTS),
  '/v1/qms/lessons': list(LESSON),
  '/v1/qms/audit-programs': list(PROGRAM),
  '/v1/qms/findings': list(MINOR, OPPORTUNITY),
  [`/v1/qms/audits/${IN_PROGRESS.id}`]: {
    body: { audit: { ...REPORTED, checklist: IN_PROGRESS.checklist }, findings: [MINOR] },
  },
  '/v1/qms/indicators': list(INDICATOR, AUTOMATIC),
  [`/v1/qms/indicators/${INDICATOR.id}/series`]: {
    body: { indicator: INDICATOR, data: MEASUREMENTS },
  },
  '/v1/qms/management-reviews': list(REVIEW_SUMMARY),
  [`/v1/qms/management-reviews/${REVIEW.id}`]: { body: REVIEW },
  '/v1/sst/incidents': list(),
  '/v1/innovation/people': list(OTHER),
  '/v1/innovation/my/ideas': list(IDEA),
  '/v1/innovation/ideas': list(IDEA, EVALUATED),
  '/v1/innovation/roadmap': { body: { data: [ITEM], products: ['ARZA ONE'] } },
  '/v1/innovation/ip-assets': list(ASSET, SOFTWARE),
  [`/v1/innovation/ip-assets/${SOFTWARE.id}`]: { body: SOFTWARE },
  '/v1/innovation/watch': list(FINDING),
  '/v1/innovation/competitors': list(RIVAL),
  '/v1/site/pages': list(PAGE),
  '/v1/site/legal-texts': list(SITE_TEXT),
  '/v1/site/submissions': list(SUBMISSION),
  '/v1/site/unsubscribes': list(),
};

/** Dirección y un texto que solo aparece cuando la pantalla ya tiene sus datos. */
const SCREENS = [
  ['/app/calidad', 'NC-2026-0001'],
  ['/app/calidad/contexto', 'Alza del dólar'],
  ['/app/calidad/procesos', 'Procesos misionales'],
  ['/app/calidad/riesgos', 'RSG-2026-0001'],
  ['/app/calidad/no-conformidades', 'NC-2026-0002'],
  ['/app/calidad/acciones', 'AC-2026-0001'],
  ['/app/calidad/lecciones', LESSON.title],
  ['/app/calidad/auditorias', 'Programa 2027'],
  [`/app/calidad/auditorias/${IN_PROGRESS.id}`, 'Datos de la auditoría'],
  ['/app/calidad/indicadores', 'IND-001'],
  [`/app/calidad/indicadores/${INDICATOR.id}`, 'Ficha del indicador'],
  ['/app/calidad/revision-direccion', 'RD-2026-0001'],
  [`/app/calidad/revision-direccion/${REVIEW.id}`, 'Datos del acta'],
  ['/app/innovacion', 'IDE-2026-0001'],
  ['/app/innovacion/ideas', 'IDE-2026-0002'],
  ['/app/innovacion/hoja-de-ruta', 'Portal de clientes'],
  ['/app/innovacion/propiedad-intelectual', 'PI-2026-0001'],
  [`/app/innovacion/propiedad-intelectual/${SOFTWARE.id}`, 'Autora externa'],
  ['/app/innovacion/vigilancia', 'Firma electrónica'],
  ['/app/sitio-web', 'Nosotros'],
  ['/app/sitio-web/textos-legales', 'Política de cookies'],
  ['/app/sitio-web/formularios', 'FRM-2026-0001'],
] as const;

async function expectClean(page: Page, path: string): Promise<void> {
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
    test(`${path} a ${String(width)} px en modo ${theme}`, async ({ page, consoleErrors }) => {
      test.slow();
      await page.setViewportSize({ width, height: 900 });
      await useTheme(page, theme);
      await mockApi(page, ROUTES);
      await page.goto(path);
      const main = page.getByRole('main');
      await expect(main.getByText(ready).first()).toBeVisible();
      const closed = main.locator('li button[aria-expanded=false]');
      if ((await closed.count()) > 0) await closed.first().click();
      await expectClean(page, path);
      for (const tab of (await main.getByRole('tab').all()).slice(1)) {
        await tab.click();
        await expectClean(page, path);
      }
      expect(consoleErrors).toEqual([]);
    });
  }
}

for (const path of [
  '/app/calidad/indicadores',
  `/app/calidad/indicadores/${INDICATOR.id}`,
  `/app/calidad/auditorias/${IN_PROGRESS.id}`,
]) {
  test(`${path}: tabla en computador y filas en celular`, async ({ page }) => {
    await mockApi(page, ROUTES);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const table = page.getByRole('main').getByRole('table').last();
    await expect(table).toBeVisible();
    await page.setViewportSize({ width: 390, height: 900 });
    await expect(page.locator('main li button[aria-expanded=false]').first()).toBeVisible();
  });
}
