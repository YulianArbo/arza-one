import { EXPENSE, OPTIONS } from '../src/features/finance/ledger-fixtures';
import { mockApi, type ApiRoutes } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';

// Ventana para exportar un reporte a Excel (B52, etapa 6): filtros e historial de descargas, sin
// violaciones de accesibilidad y sin salirse de la pantalla del celular. Datos ficticios.

const API: ApiRoutes = {
  '/v1/finance/options': { body: OPTIONS },
  '/v1/finance/expenses': { body: { data: [EXPENSE] } },
  '/v1/reports/expenses/downloads': {
    body: {
      total: 2,
      by_person: [{ person: 'Ana Pérez', count: 2, last_at: '2026-12-20T15:00:00.000Z' }],
      data: [
        {
          id: '01999a00-0000-7000-8000-0000000fb901',
          person: 'Ana Pérez',
          downloaded_at: '2026-12-20T15:00:00.000Z',
          format: 'xlsx',
          filters: 'desde el 01/12/2026 hasta el 20/12/2026',
          row_count: 12,
        },
      ],
    },
  },
};

for (const theme of ['light', 'dark'] as const) {
  for (const width of [1280, 375]) {
    test(`exportar gastos en modo ${theme} a ${String(width)} px`, async ({
      page,
      consoleErrors,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await useTheme(page, theme);
      await mockApi(page, API);
      await page.goto('/app/finanzas/gastos');
      await page.getByRole('button', { name: 'Exportar a Excel' }).click();
      const dialog = page.getByRole('dialog', { name: 'Gastos' });
      await expect(dialog.getByText('Se ha descargado 2 veces.')).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Descargar Excel' })).toBeVisible();
      const box = await dialog.boundingBox();
      expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? width + 1) <= width).toBe(true);
      expect(await accessibilityViolations(page)).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  }
}
