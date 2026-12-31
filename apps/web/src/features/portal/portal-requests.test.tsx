import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithApi } from '../../test-support/fake-api';
import {
  ARTICLE_ID,
  CLIENT_ADMIN,
  PROJECT_ID,
  PortalScreen,
  TICKET_ID,
  servePortal,
} from '../../test-support/portal-fixtures';
import { PortalDocumentsPage } from './portal-documents';
import { PortalHomePage } from './portal-home';
import { PortalInvoicesPage } from './portal-invoices';
import { PortalMyDataPage } from './portal-my-data';
import { PortalProjectPage } from './portal-project';
import { PortalProjectsPage } from './portal-projects';
import { PortalApprovalsPage, PortalSignaturesPage } from './portal-signatures';
import { PortalSupportPage } from './portal-support';
import { PortalArticlePage, PortalTicketPage } from './portal-ticket';
import { PortalUsersPage } from './portal-users';

// Qué pide cada pantalla del portal a la API al abrirse, una sola vez (31/12/2026): el diseño no
// agrega consultas. Datos ficticios.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/portal',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const SCREENS: readonly (readonly [string, ReactNode, readonly string[]])[] = [
  ['Inicio', <PortalHomePage key="s" />, ['home', 'projects']],
  ['Proyectos', <PortalProjectsPage key="s" />, ['projects']],
  ['Proyecto', <PortalProjectPage key="s" id={PROJECT_ID} />, [`projects/${PROJECT_ID}`]],
  ['Por aprobar', <PortalApprovalsPage key="s" />, ['signatures']],
  ['Contratos y firmas', <PortalSignaturesPage key="s" />, ['contracts', 'signatures']],
  ['Facturas', <PortalInvoicesPage key="s" />, ['invoices']],
  ['Soporte', <PortalSupportPage key="s" />, ['articles', 'pqrsf', 'tickets']],
  ['Solicitud', <PortalTicketPage key="s" id={TICKET_ID} />, [`tickets/${TICKET_ID}`]],
  ['Artículo', <PortalArticlePage key="s" id={ARTICLE_ID} />, [`articles/${ARTICLE_ID}`]],
  ['Documentos', <PortalDocumentsPage key="s" />, ['documents']],
  ['Usuarios', <PortalUsersPage key="s" />, ['users']],
  [
    'Mis datos',
    <PortalMyDataPage key="s" />,
    ['me', 'me/privacy-requests', 'me/privacy-requests/notice'],
  ],
];

describe('peticiones de cada pantalla', () => {
  it.each(SCREENS)('%s', async (_name, screen, expected) => {
    const sent = servePortal(CLIENT_ADMIN);
    renderWithApi(<PortalScreen>{screen}</PortalScreen>);
    const asked = (): string[] =>
      sent
        .filter((request) => request.path.startsWith('/v1/portal/'))
        .map((request) => request.path.replace('/v1/portal/', ''))
        .sort();
    await vi.waitFor(() => {
      expect(asked()).toEqual(expected);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(asked()).toEqual(expected);
  });
});
