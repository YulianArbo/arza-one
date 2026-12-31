import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../../lib/theme/theme-provider';
import { json, renderWithApi, type SentRequest } from '../../test-support/fake-api';
import {
  CLIENT_ADMIN,
  CLIENT_USER,
  PROJECT_ID,
  PortalScreen,
  TERMS,
  TICKET_ID,
  ARTICLE_ID,
  servePortal,
} from '../../test-support/portal-fixtures';
import { PortalArticlePage, PortalTicketPage } from './portal-ticket';
import { PortalGate } from './portal-gate';
import { PortalProjectPage } from './portal-projects';
import { PORTAL_SECTIONS, portalModule, portalPath, portalSectionAt } from './portal-sections';
import { PortalShell } from './portal-shell';

// Marco del portal de clientes (31/12/2026): menú lateral, color por sección, «Volver» y ruta de
// navegación. Datos ficticios.

const route = vi.hoisted(() => ({ pathname: '/portal' }));
vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function open(
  pathname: string,
  page = <p>Contenido</p>,
  permissions = CLIENT_ADMIN,
  extra: Parameters<typeof servePortal>[1] = {},
): SentRequest[] {
  route.pathname = pathname;
  const sent = servePortal(permissions, extra);
  renderWithApi(
    <ThemeProvider initialTheme="light">
      <PortalScreen>
        <PortalShell>
          <PortalGate>{page}</PortalGate>
        </PortalShell>
      </PortalScreen>
    </ThemeProvider>,
  );
  return sent;
}

/** Color del marco: el primer contenedor con módulo. */
function shownModule(): string | null {
  return screen.getByRole('main').closest('[data-module]')?.getAttribute('data-module') ?? null;
}

const trail = (): HTMLElement => screen.getByRole('navigation', { name: 'Ruta de navegación' });

/** Cada ficha: su dirección, su pantalla y a dónde vuelve. */
const RECORD_PAGES = [
  [
    `/portal/proyectos/${PROJECT_ID}`,
    <PortalProjectPage key="p" id={PROJECT_ID} />,
    'Volver a Proyectos',
    '/portal/proyectos',
  ],
  [
    `/portal/soporte/${TICKET_ID}`,
    <PortalTicketPage key="t" id={TICKET_ID} />,
    'Volver a Soporte',
    '/portal/soporte',
  ],
  [
    `/portal/soporte/ayuda/${ARTICLE_ID}`,
    <PortalArticlePage key="a" id={ARTICLE_ID} />,
    'Volver a Soporte',
    '/portal/soporte',
  ],
] as const;

describe('menú del portal', () => {
  it('el administrador ve las nueve secciones, en su orden, y se marca la actual', async () => {
    open('/portal/facturas');
    expect(await screen.findByRole('link', { name: 'Usuarios' })).toHaveAttribute(
      'href',
      '/portal/usuarios',
    );
    const links = within(
      screen.getByRole('navigation', { name: 'Secciones del portal' }),
    ).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(
      PORTAL_SECTIONS.map((section) => section.label),
    );
    expect(links[0]).toHaveAttribute('href', '/portal');
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([
      screen.getByRole('link', { name: 'Facturas', current: 'page' }),
    ]);
  });

  it('el usuario del cliente ve solo lo que su rol permite', async () => {
    open('/portal', undefined, CLIENT_USER);
    await screen.findByRole('link', { name: 'Proyectos' });
    const menu = within(screen.getByRole('navigation', { name: 'Secciones del portal' }));
    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Inicio',
      'Proyectos',
      'Soporte',
      'Documentos',
      'Mis datos',
    ]);
  });

  it('cada opción lleva el color de su sección', async () => {
    open('/portal');
    const option = (await screen.findByRole('link', { name: 'Soporte' })).closest('li');
    expect(option).toHaveAttribute('data-module', 'portal-soporte');
  });
});

describe('menú del portal en celular', () => {
  it('se abre con «Abrir menú» y se cierra al elegir', async () => {
    open('/portal');
    await screen.findByRole('link', { name: 'Soporte' });
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const panel = screen.getByRole('dialog');
    await userEvent.click(within(panel).getByRole('link', { name: 'Inicio' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});

describe('color de cada sección', () => {
  it('ninguna clave se repite y la ficha usa la de su sección', () => {
    const keys = PORTAL_SECTIONS.map(portalModule);
    expect(new Set(keys).size).toBe(9);
    for (const section of PORTAL_SECTIONS.slice(1)) {
      expect(portalSectionAt(`${portalPath(section)}/0199`)).toBe(section);
    }
    expect(portalModule(portalSectionAt('/portal/otra'))).toBe('portal-inicio');
  });

  it('el marco toma el color de la sección', async () => {
    open('/portal/soporte');
    expect(await screen.findByText('Contenido')).toBeVisible();
    expect(shownModule()).toBe('portal-soporte');
  });

  it('el primer ingreso usa el color de Inicio aunque la dirección sea otra', async () => {
    open('/portal/facturas', undefined, CLIENT_ADMIN, {
      'GET /v1/portal/terms': () => json({ ...TERMS, status: 'pending', accepted_at: null }),
    });
    expect(await screen.findByRole('heading', { name: 'Antes de empezar' })).toBeVisible();
    expect(shownModule()).toBe('portal-inicio');
    expect(screen.queryByText('Contenido')).toBeNull();
  });
});

describe('«Volver» y ruta de navegación', () => {
  it('en el inicio solo dice dónde está', async () => {
    open('/portal');
    await screen.findByText('Contenido');
    expect(trail()).toHaveTextContent(/^Portal de clientes$/u);
    expect(screen.queryByRole('link', { name: /^Volver/u })).toBeNull();
  });

  it('en una sección ofrece volver al portal', async () => {
    open('/portal/documentos');
    await screen.findByText('Contenido');
    expect(screen.getByRole('link', { name: 'Volver al portal' })).toHaveAttribute(
      'href',
      '/portal',
    );
    expect(within(trail()).getByRole('link', { name: 'Portal de clientes' })).toHaveAttribute(
      'href',
      '/portal',
    );
    expect(within(trail()).getByText('Documentos')).toHaveAttribute('aria-current', 'page');
  });
});

describe('«Volver» y ruta en una ficha', () => {
  it.each(RECORD_PAGES)(
    'en la ficha %s vuelve a su sección y dice su nombre',
    async (path, page, label, href) => {
      const sent = open(path, page);
      const title = await screen.findByRole('heading', { level: 1 });
      expect(screen.getAllByRole('link', { name: label })).toHaveLength(1);
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
      expect(trail()).toHaveTextContent(title.textContent);
      // La barra lee lo que la pantalla ya pidió: ninguna petición se repite.
      const paths = sent.map((request) => `${request.method} ${request.path}`);
      expect(new Set(paths).size).toBe(paths.length);
    },
  );

  it('antes de aceptar los términos no pide la ficha', async () => {
    const sent = open(
      `/portal/proyectos/${PROJECT_ID}`,
      <PortalProjectPage id={PROJECT_ID} />,
      CLIENT_ADMIN,
      { 'GET /v1/portal/terms': () => json({ ...TERMS, status: 'pending', accepted_at: null }) },
    );
    await screen.findByRole('heading', { name: 'Antes de empezar' });
    expect(within(trail()).getByText('Proyecto')).toBeVisible();
    expect(sent.some((request) => request.path.includes('/v1/portal/projects'))).toBe(false);
  });
});
