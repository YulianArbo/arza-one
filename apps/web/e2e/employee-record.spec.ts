import type { Page } from '@playwright/test';

import { EMPLOYEE_URL, mockEmployeeRecord } from './support/employee-record';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Ficha del colaborador con la estructura del 28/12/2026: encabezado, expediente, nueve pestañas y
// filas que se abren.

const TABS = [
  ['Datos personales', 'Barranquilla, Atlántico'],
  ['Estudios y cursos', 'Técnico ficticio en sistemas'],
  ['Experiencia', 'Experiencia total'],
  ['Referencias', 'Luz Ficticia'],
  ['Seguridad social', 'Registre la afiliación a la ARL'],
  ['Salud', 'Solo el concepto de aptitud'],
  ['Contrato y otrosíes', 'OTR-2026-0009'],
  ['Documentos', 'Historia laboral (RE-GTH-002)'],
  ['Registro de consultas', 'Líder de Talento'],
] as const;

const overflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const [width, theme] of [
  [390, 'light'],
  [1440, 'dark'],
] as const) {
  test(`las nueve pestañas a ${String(width)} px en modo ${theme}`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    await useTheme(page, theme);
    await mockEmployeeRecord(page);
    await page.goto(EMPLOYEE_URL);
    await expect(
      page.getByRole('heading', { name: 'Ana Prueba Ficticia', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(TABS.length);
    for (const [name, text] of TABS) {
      await page.getByRole('tab', { name }).click();
      const panel = page.getByRole('tabpanel');
      await expect(panel.getByText(text).first()).toBeVisible();
      const row = panel.locator('li button[aria-expanded=false]').first();
      if ((await row.count()) > 0) await row.click();
      expect(await accessibilityViolations(page), name).toEqual([]);
      expect(await overflow(page), name).toBeLessThanOrEqual(0);
    }
  });
}

test('el expediente lleva a Documentos y dice cuántos ítems van', async ({ page }) => {
  await mockEmployeeRecord(page);
  await page.goto(EMPLOYEE_URL);
  const strips = page.getByRole('button', { name: /15 de 19/u });
  await strips.click();
  await expect(page.getByRole('tab', { name: 'Documentos (faltan 3)' })).toBeFocused();
  await expect(page.getByRole('tab', { selected: true })).toHaveAccessibleName(/^Documentos/u);
});

test('la fila se abre con el teclado, solo una a la vez, y «Quitar» pregunta', async ({ page }) => {
  await mockEmployeeRecord(page);
  await page.goto(EMPLOYEE_URL);
  await page.getByRole('tab', { name: 'Estudios y cursos' }).click();
  const first = page.getByRole('button', { name: /^Técnico ficticio en sistemas/u });
  const second = page.getByRole('button', { name: /^Curso ficticio de alturas/u });
  await first.press('Enter');
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await second.press('Space');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'Quitar Curso ficticio de alturas' }).click();
  const question = page.getByRole('alertdialog', { name: 'Quitar Curso ficticio de alturas' });
  await expect(question.getByRole('button', { name: 'Sí, quitar' })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});
