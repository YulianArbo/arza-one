import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { json, noContent, renderWithApi } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import {
  CLIENT_ADMIN,
  CLIENT_USER,
  DOWNLOAD_LINK,
  ENVELOPE_ID,
  PROJECT_ID,
  PortalScreen,
  TERMS,
  servePortal,
  signature,
} from '../../test-support/portal-fixtures';
import { PortalDocumentsPage } from './portal-documents';
import { PortalGate } from './portal-gate';
import { PortalHomePage } from './portal-home';
import { PortalInvoicesPage } from './portal-invoices';
import { PortalProjectPage } from './portal-project';
import { PortalProjectsPage } from './portal-projects';
import { PortalApprovalsPage, PortalSignaturesPage } from './portal-signatures';

// Pantallas del portal del cliente (B30): la puerta de los términos, el inicio, los proyectos, lo
// que espera su firma y los documentos. Datos ficticios.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/portal',
}));

const assign = vi.fn();

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('location', { assign, href: 'http://app.test/portal', pathname: '/portal' });
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  assign.mockReset();
});

function show(ui: ReactNode): void {
  renderWithApi(<PortalScreen>{ui}</PortalScreen>);
}

describe('términos del primer ingreso', () => {
  it('pide aceptar los términos antes de mostrar el portal', async () => {
    const pending = { ...TERMS, status: 'pending', accepted_at: null };
    const sent = servePortal(CLIENT_ADMIN, {
      'GET /v1/portal/terms': () => json(pending),
      'POST /v1/portal/terms/acceptance': () => noContent(),
    });
    show(<PortalGate>Contenido del portal</PortalGate>);
    expect(await screen.findByText('Términos de uso del portal')).toBeVisible();
    expect(screen.queryByText('Contenido del portal')).toBeNull();
    expect(screen.getByLabelText(/Leí y acepto/u)).not.toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    expect(screen.getByText('Marque la casilla para aceptar.')).toBeVisible();
    await userEvent.click(screen.getByLabelText(/Leí y acepto/u));
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    await vi.waitFor(() => {
      const accepted = sent.find((r) => r.path === '/v1/portal/terms/acceptance');
      expect(accepted?.body).toEqual({ notice_ids: TERMS.documents.map((d) => d.id) });
    });
  });

  it('avisa si el portal todavía no está disponible y muestra el portal si ya aceptó', async () => {
    servePortal(CLIENT_ADMIN, {
      'GET /v1/portal/terms': () => json({ ...TERMS, status: 'unavailable', documents: [] }),
    });
    show(<PortalGate>Contenido del portal</PortalGate>);
    expect(await screen.findByText(/todavía no está disponible/u)).toBeVisible();
    vi.unstubAllGlobals();
    servePortal(CLIENT_ADMIN);
    show(<PortalGate>Contenido del portal</PortalGate>);
    expect(await screen.findByText('Contenido del portal')).toBeVisible();
  });
});

describe('inicio', () => {
  it('muestra lo pendiente según el rol y los próximos hitos', async () => {
    servePortal(CLIENT_ADMIN);
    show(<PortalHomePage />);
    expect(await screen.findByRole('heading', { name: 'Su espacio de cliente' })).toBeVisible();
    expect(screen.getByText('Demo Uno S.A.S.')).toBeVisible();
    expect(await screen.findByRole('heading', { name: 'Portal de autogestión' })).toBeVisible();
    expect(screen.getByText('40 %', { selector: 'p' })).toBeVisible();
    expect(screen.getByText('Entrega 1 prevista el 01/12/2026.')).toBeVisible();
    expect(screen.getByRole('link', { name: '1 acta de entrega por aprobar' })).toHaveAttribute(
      'href',
      '/portal/por-aprobar',
    );
    expect(screen.getByRole('link', { name: '1 documento por firmar' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Consultar soporte' })).toHaveAttribute(
      'href',
      '/portal/soporte',
    );
    expect(screen.getByRole('link', { name: /Entrega 1/u })).toHaveAttribute(
      'href',
      `/portal/proyectos/${PROJECT_ID}`,
    );
  });

  it('el usuario del cliente no ve lo que no le toca y sin hitos lo dice', async () => {
    servePortal(CLIENT_USER, {
      'GET /v1/portal/home': () =>
        json({
          company: 'Demo Uno S.A.S.',
          projects: 0,
          next_milestones: [],
          pending: { signatures: 0, approvals: 0, open_tickets: 0, waiting_tickets: 0 },
        }),
    });
    show(<PortalHomePage />);
    expect(await screen.findByText('Sin hitos próximos')).toBeVisible();
    expect(await screen.findByText('No tiene nada pendiente por revisar.')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Abrir aprobaciones' })).toBeNull();
  });
});

describe('proyectos', () => {
  it('lista los proyectos con su avance y abre la ficha sin dinero', async () => {
    servePortal(CLIENT_ADMIN);
    show(<PortalProjectsPage />);
    expect(await screen.findByRole('heading', { name: 'Proyectos' })).toBeVisible();
    expect(await screen.findByText('40 % de avance · próximo hito el 01/12/2026')).toBeVisible();
    expect(await screen.findByRole('progressbar', { name: 'Avance' })).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
    show(<PortalProjectPage id={PROJECT_ID} />);
    await userEvent.click(await screen.findByRole('tab', { name: 'Entregables' }));
    await openRow('Módulo de facturas');
    expect(screen.getByText('En firma del cliente · responder antes del 17/11/2026')).toBeVisible();
    expect(screen.getByText('Entrega 1', { selector: 'span' })).toBeVisible();
  });

  it('sin proyectos explica a quién pedirlos', async () => {
    servePortal(CLIENT_USER, { 'GET /v1/portal/projects': () => json({ data: [] }) });
    show(<PortalProjectsPage />);
    expect(await screen.findByText('Aún no hay proyectos para mostrar')).toBeVisible();
  });
});

describe('aprobar y firmar', () => {
  it('muestra una franja por firma con su cuenta en texto', async () => {
    servePortal(CLIENT_ADMIN, {
      'GET /v1/portal/signatures': () => json({ pending: [signature({ signed: 1 })], recent: [] }),
    });
    show(<PortalApprovalsPage />);
    const strips = await screen.findByRole('img', { name: '1 de 2 firmas' });
    expect([...strips.children].map((strip) => strip.getAttribute('data-strip'))).toEqual([
      'done',
      'empty',
    ]);
    expect(screen.getByText('1 de 2 firmas · vence el 22/11/2026')).toBeVisible();
  });

  it('abre la pantalla de firma con el enlace nuevo', async () => {
    const url = 'http://app.test/firmar#token=llave';
    servePortal(CLIENT_ADMIN, {
      [`POST /v1/portal/signatures/${ENVELOPE_ID}/link`]: () => json({ url }),
    });
    show(<PortalApprovalsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Revisar y firmar' }));
    await vi.waitFor(() => {
      expect(assign).toHaveBeenCalledWith(url);
    });
  });
});

describe('firmas y contratos', () => {
  it('dice cuándo espera a otra persona y descarga el contrato firmado', async () => {
    const sent = servePortal(CLIENT_ADMIN, {
      'GET /v1/portal/signatures': () =>
        json({
          pending: [
            signature({ kind: 'contract', my_turn: false, can_sign: false }),
            signature({ id: PROJECT_ID, kind: 'amendment', can_sign: false }),
          ],
          recent: [],
        }),
      'POST /v1/portal/contracts/01999a00-0000-7000-8000-0000000fa201/link': () =>
        json(DOWNLOAD_LINK, 201),
    });
    show(<PortalSignaturesPage />);
    expect(await screen.findByText('Espera la firma de otra persona.')).toBeVisible();
    expect(screen.getByText(/su rol no le permite/u)).toBeVisible();
    await openRow('CTR-2026-0001');
    expect(screen.getByText(/45.000.000/u)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: /^Descargar firmado/u }));
    await vi.waitFor(() => {
      expect(sent.some((r) => r.path === '/v1/files/download/llave')).toBe(true);
    });
  });
});

describe('sin nada por aprobar', () => {
  it('sin nada por aprobar lo dice', async () => {
    servePortal(CLIENT_ADMIN, {
      'GET /v1/portal/signatures': () => json({ pending: [], recent: [] }),
    });
    show(<PortalApprovalsPage />);
    expect(await screen.findByText('No hay actas que esperen su aprobación')).toBeVisible();
  });
});

describe('documentos', () => {
  it('descarga un documento compartido', async () => {
    const sent = servePortal(CLIENT_ADMIN, {
      'POST /v1/portal/documents/shared/01999a00-0000-7000-8000-0000000fa601/link': () =>
        json(DOWNLOAD_LINK, 201),
    });
    show(<PortalDocumentsPage />);
    await openRow('Manual de usuario');
    await userEvent.click(screen.getByRole('button', { name: 'Descargar: Manual de usuario' }));
    await vi.waitFor(() => {
      expect(sent.some((r) => r.path === '/v1/files/download/llave')).toBe(true);
    });
  });

  it('sin documentos lo dice', async () => {
    servePortal(CLIENT_USER, { 'GET /v1/portal/documents': () => json({ data: [] }) });
    show(<PortalDocumentsPage />);
    expect(await screen.findByText('Aún no hay documentos')).toBeVisible();
  });
});

describe('facturas y notas crédito', () => {
  it('muestra documentos fiscales emitidos y ofrece descargar facturas y notas crédito', async () => {
    servePortal(CLIENT_ADMIN, {
      'GET /v1/portal/invoices': () =>
        json({
          data: [
            {
              id: '01999a00-0000-7000-8000-0000000fa701',
              code: 'FAC-2026-0001',
              status: 'partially_paid',
              issue_date: '2026-11-08',
              due_date: '2026-12-08',
              total: '1190.00',
              fiscal_number: 'FE-001',
              fiscal_uuid: null,
              fiscal_file_id: '01999a00-0000-7000-8000-0000000fa702',
              credit_notes: [
                {
                  id: '01999a00-0000-7000-8000-0000000fa703',
                  issue_date: '2026-11-09',
                  amount: '200.00',
                  fiscal_number: 'NC-001',
                  fiscal_uuid: null,
                },
              ],
            },
          ],
        }),
    });
    show(<PortalInvoicesPage />);
    await openRow('Factura FE-001');
    expect(screen.getByText('FAC-2026-0001')).toBeVisible();
    expect(screen.getByText(/Nota crédito NC-001/u)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Descargar factura: FE-001' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Descargar nota crédito: NC-001' })).toBeVisible();
  });
});
