import { cleanup, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { json, renderWithApi } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import {
  CLIENT_ADMIN,
  CLIENT_USER,
  PROJECT,
  PROJECT_ID,
  PortalScreen,
  servePortal,
} from '../../test-support/portal-fixtures';
import { PortalHomePage } from './portal-home';
import { PortalProjectPage } from './portal-project';

// Avance de un proyecto en el portal (31/12/2026): las franjas dicen lo mismo que su texto. Datos
// ficticios.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/portal',
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

function openProject(changes: object): void {
  servePortal(CLIENT_ADMIN, {
    [`GET /v1/portal/projects/${PROJECT_ID}`]: () => json({ ...PROJECT, ...changes }),
  });
  renderWithApi(
    <PortalScreen>
      <PortalProjectPage id={PROJECT_ID} />
    </PortalScreen>,
  );
}

function filled(strips: HTMLElement): number {
  return strips.querySelectorAll('[data-strip="done"]').length;
}

describe('camino del proyecto', () => {
  it.each([
    ['planning', 'Paso 1 de 4: En planeación', 1, 'Sigue: En ejecución'],
    ['in_progress', 'Paso 2 de 4: En ejecución', 2, 'Sigue: En cierre'],
    ['at_risk', 'Paso 2 de 4: En riesgo', 2, 'Sigue: En cierre'],
    ['closing', 'Paso 3 de 4: En cierre', 3, 'Sigue: Cerrado'],
    ['closed', 'Paso 4 de 4: Cerrado', 4, 'Es el último paso'],
    ['paused', 'Pausado: Sin avance mientras esté pausado', 0, 'Sin avance mientras esté pausado'],
  ])('%s: %s', async (status, name, count, note) => {
    openProject({ status });
    const path = await screen.findByRole('img', { name });
    expect(path.children).toHaveLength(4);
    expect(filled(path)).toBe(count);
    expect(screen.getByText(note)).toBeVisible();
  });
});

describe('hitos del proyecto', () => {
  it('cumplido y listo para facturar llenan su franja, en su orden', async () => {
    const [first] = PROJECT.milestones;
    openProject({
      milestones: ['done', 'pending', 'billable'].map((status, index) => ({
        ...first,
        id: `01999a00-0000-7000-8000-0000000fa01${String(index)}`,
        name: `Entrega ${String(index + 1)}`,
        status,
      })),
    });
    const strips = await screen.findByRole('img', { name: '2 de 3 hitos cumplidos' });
    expect([...strips.children].map((strip) => strip.getAttribute('data-strip'))).toEqual([
      'done',
      'empty',
      'done',
    ]);
    const list = within(screen.getByRole('list', { name: 'Hitos' }));
    expect(list.getByText('Listo para facturar')).toBeVisible();
    expect(list.getAllByText('01/12/2026')).toHaveLength(3);
  });
});

describe('colores del inicio', () => {
  it('cada cosa por revisar lleva el color de su sección, y los hitos el de Proyectos', async () => {
    servePortal(CLIENT_ADMIN);
    renderWithApi(
      <PortalScreen>
        <PortalHomePage />
      </PortalScreen>,
    );
    const moduleOf = (name: RegExp): string | null | undefined =>
      screen.getByRole('link', { name }).closest('[data-module]')?.getAttribute('data-module');
    await screen.findByRole('link', { name: /por aprobar/u });
    expect(moduleOf(/por aprobar/u)).toBe('portal-por-aprobar');
    expect(moduleOf(/por firmar/u)).toBe('portal-firmas');
    expect(moduleOf(/Entrega 1/u)).toBe('portal-proyectos');
    await screen.findByRole('link', { name: 'Ver mis proyectos' });
    expect(moduleOf(/Ver mis proyectos/u)).toBe('portal-proyectos');
  });
});

describe('abrir aprobaciones desde un entregable', () => {
  const deliverable = PROJECT.deliverables[0];

  async function openDeliverable(status: string, session: typeof CLIENT_ADMIN): Promise<void> {
    servePortal(session, {
      [`GET /v1/portal/projects/${PROJECT_ID}`]: () =>
        json({
          ...PROJECT,
          deliverables: [{ ...deliverable, acceptance: { ...deliverable?.acceptance, status } }],
        }),
    });
    renderWithApi(
      <PortalScreen>
        <PortalProjectPage id={PROJECT_ID} />
      </PortalScreen>,
    );
    await userEvent.click(await screen.findByRole('tab', { name: 'Entregables' }));
    await openRow(deliverable?.name ?? '');
    expect(screen.getByText('Acta')).toBeVisible();
  }

  it('sale con el acta en firma y lleva a «Por aprobar»', async () => {
    await openDeliverable('in_signature', CLIENT_ADMIN);
    expect(screen.getByRole('link', { name: 'Abrir aprobaciones' })).toHaveAttribute(
      'href',
      '/portal/por-aprobar',
    );
  });

  it('no sale sin permiso para ver contratos ni con el acta ya aceptada', async () => {
    await openDeliverable('in_signature', CLIENT_USER);
    expect(screen.queryByRole('link', { name: 'Abrir aprobaciones' })).toBeNull();
    cleanup();
    await openDeliverable('accepted', CLIENT_ADMIN);
    expect(screen.queryByRole('link', { name: 'Abrir aprobaciones' })).toBeNull();
  });
});
