import { mockApi, mockPermissions } from './support/api-mock';
import { accessibilityViolations, expect, test, useTheme } from './support/fixtures';
import { DEFINITION_ID, TASK_ID, WF_API } from './support/workflow-api';

// Pantallas del motor de flujos de B15: «Mis tareas», una tarea con su historial y el editor de
// flujos, con accesibilidad WCAG 2.2 AA en modo claro y oscuro, y quien no tiene permiso.

const PAGES = [
  { path: '/app/mis-tareas', ready: 'Borrador: Compra de portátiles' },
  { path: `/app/mis-tareas/${TASK_ID}`, ready: 'Datos de la tarea' },
  { path: `/app/administracion/flujos/${DEFINITION_ID}`, ready: 'Transiciones' },
];

for (const theme of ['light', 'dark'] as const) {
  test.describe(`flujos y tareas en modo ${theme === 'light' ? 'claro' : 'oscuro'}`, () => {
    // Mismo margen que terceros y archivos: equipo con poca memoria y servidor recién encendido.
    test.slow();
    for (const { path, ready } of PAGES) {
      test(`${path} no tiene violaciones de accesibilidad`, async ({ page, consoleErrors }) => {
        await useTheme(page, theme);
        await mockApi(page, WF_API);
        await page.goto(path);
        await expect(page.getByText(ready).first()).toBeVisible();
        expect(await accessibilityViolations(page)).toEqual([]);
        expect(consoleErrors).toEqual([]);
      });
    }
  });
}

test.describe('quien no atiende tareas', () => {
  test('no ve «Mis tareas» en el menú y ve «Sin permiso» si escribe la dirección', async ({
    page,
  }) => {
    await mockPermissions(page, { roles: [], permissions: [] });
    await mockApi(page, WF_API);
    await page.goto('/app/mis-tareas');
    await expect(page.getByText('No tiene acceso a esta sección')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mis tareas' })).toHaveCount(0);
  });
});
