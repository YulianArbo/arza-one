import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { JSX } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  apiError,
  json,
  mockApi,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { downloadReport } from '../../test-support/report-export';
import { ReportExport } from './report-export';

// Ventana de exportación (B52, etapa 6): filtros, descarga, historial y permisos.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/finanzas',
}));

const HISTORY = {
  total: 3,
  by_person: [
    { person: 'Ana Gómez', count: 2, last_at: '2026-12-20T15:00:00.000Z' },
    { person: 'Luis Peña', count: 1, last_at: '2026-12-19T15:00:00.000Z' },
  ],
  data: [
    {
      id: '0195f3a2-7c41-7b9e-9d2a-3f4e5a6b7c8d',
      person: 'Ana Gómez',
      downloaded_at: '2026-12-20T15:00:00.000Z',
      format: 'xlsx',
      filters: 'desde el 01/12/2026',
      row_count: 12,
    },
    {
      id: '0195f3a2-7c41-7b9e-9d2a-3f4e5a6b7c8e',
      person: 'Luis Peña',
      downloaded_at: '2026-12-19T15:00:00.000Z',
      format: 'csv',
      filters: 'diciembre de 2026',
      row_count: 1,
    },
  ],
};

const FINANCE = ['finance.ledger.read', 'finance.budget.read', 'finance.export'] as const;
const EXPENSES = '/v1/reports/expenses';

function show(
  ui: JSX.Element,
  routes: Parameters<typeof mockApi>[0] = {},
  permissions: readonly PermissionCode[] = FINANCE,
): SentRequest[] {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:r'), revokeObjectURL: vi.fn() }),
  );
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf([...permissions])),
    ...routes,
  });
  renderWithApi(<Screen>{ui}</Screen>);
  return sent;
}

function excel(name: string): Response {
  return new Response('PK', {
    headers: { 'Content-Disposition': `attachment; filename="${name}"` },
  });
}

const EMPTY = { total: 0, by_person: [], data: [] };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('exportar un reporte', () => {
  it('descarga con el rango elegido y muestra quién lo ha descargado y cuántas veces', async () => {
    const sent = show(<ReportExport report="expenses" />, {
      [`GET ${EXPENSES}/downloads`]: () => json(HISTORY),
      [`POST ${EXPENSES}/export`]: () => excel('gastos-2026-12-26.xlsx'),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Exportar a Excel' }));
    const dialog = await screen.findByRole('dialog', { name: 'Gastos' });
    expect(within(dialog).getByText(/Código por asignar/u)).toBeVisible();
    expect(await within(dialog).findByText('Se ha descargado 3 veces.')).toBeVisible();
    expect(within(dialog).getAllByText('Ana Gómez')).toHaveLength(2);
    expect(within(dialog).getByText('desde el 01/12/2026')).toBeVisible();
    await userEvent.type(within(dialog).getByLabelText('Desde'), '2026-12-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Descargar Excel' }));
    expect(
      await within(dialog).findByText('Descargamos el archivo gastos-2026-12-26.xlsx.'),
    ).toBeVisible();
    expect(sent.find(({ method }) => method === 'POST')?.body).toEqual({ from: '2026-12-01' });
    // El historial se vuelve a pedir después de descargar.
    expect(sent.filter(({ path }) => path.endsWith('/downloads'))).toHaveLength(2);
  });
});

describe('filtros del reporte', () => {
  it('no envía un rango al revés ni un año fuera de lo permitido', async () => {
    const sent = show(
      <>
        <ReportExport report="expenses" label="Gastos" />
        <ReportExport report="budget" label="Presupuesto" />
      </>,
      {
        [`GET ${EXPENSES}/downloads`]: () => json(EMPTY),
        'GET /v1/reports/budget/downloads': () => json(EMPTY),
      },
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Gastos' }));
    await userEvent.type(await screen.findByLabelText('Desde'), '2026-12-31');
    await userEvent.type(screen.getByLabelText('Hasta'), '2026-12-01');
    await userEvent.click(screen.getByRole('button', { name: 'Descargar Excel' }));
    expect(screen.getByText(/fecha final debe ser igual o posterior/u)).toBeVisible();
    expect(await screen.findByText('Nadie ha descargado este reporte.')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Presupuesto' }));
    await userEvent.clear(await screen.findByLabelText(/^Año/u));
    await userEvent.click(screen.getByRole('button', { name: 'Descargar Excel' }));
    expect(screen.getByText('Escriba un año desde 2020')).toBeVisible();
    expect(sent.some(({ method }) => method === 'POST')).toBe(false);
  });
});

describe('avisos y permisos', () => {
  it('explica cuando el reporte es demasiado grande', async () => {
    show(<ReportExport report="expenses" />, {
      [`GET ${EXPENSES}/downloads`]: () => json(EMPTY),
      [`POST ${EXPENSES}/export`]: () =>
        apiError(422, 'REPORT_TOO_LARGE', 'El reporte tiene más de 10000 filas.'),
    });
    await downloadReport();
    expect(await screen.findByText(/más de 10000 filas/u)).toBeVisible();
  });

  it('no aparece sin el permiso del reporte', async () => {
    show(
      <>
        <p>Pantalla</p>
        <ReportExport report="staff" label="Personal" />
        <ReportExport report="expenses" />
      </>,
    );
    expect(await screen.findByRole('button', { name: 'Exportar a Excel' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Personal' })).toBeNull();
  });
});
