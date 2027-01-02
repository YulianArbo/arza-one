import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ASSET, ASSIGNED, MAINTENANCE } from '../features/assets/asset-fixtures';
import { AssetsPanel } from '../features/assets/assets-panel';
import { MaintenancePanel } from '../features/assets/maintenance-panel';
import { MasterList } from '../features/documents/master-list';
import { RetentionRules } from '../features/documents/retention-rules';
import { ClosingPanel } from '../features/finance/closing-panel';
import { ExpensesPanel } from '../features/finance/expenses-panel';
import {
  BATCHES,
  EXPENSE,
  OPTIONS as LEDGER_OPTIONS,
  PERIODS,
  PETTY_CASH,
} from '../features/finance/ledger-fixtures';
import { PettyCashPanel } from '../features/finance/petty-cash-panel';
import { RecordDetail } from '../features/forms/record-detail';
import { ComparisonPanel } from '../features/purchases/comparison-panel';
import { EvaluationsPanel } from '../features/purchases/evaluations-panel';
import { OrdersPanel } from '../features/purchases/orders-panel';
import {
  EVALUATION,
  OPTIONS,
  ORDER,
  QUOTE,
  RECEIPT,
  REQUEST,
  TRAVEL,
} from '../features/purchases/purchase-fixtures';
import { ReceiptsPanel } from '../features/purchases/receipts-panel';
import { RequestsPanel } from '../features/purchases/requests-panel';
import { TravelPanel } from '../features/purchases/travel-panel';
import { Screen } from '../test-support/core-fixtures';
import { DOCUMENT_ID, PROCESS_ID, QUALITY_SGC, serveDocuments } from '../test-support/doc-fixtures';
import { SESSION, json, mockApi, renderWithApi } from '../test-support/fake-api';
import { COMPLETED, FORM_READER, RECORD_ID, serveForms } from '../test-support/form-fixtures';
import { permissionsOf } from '../test-support/party-fixtures';
import { RETENTION_QUALITY, ruleOf } from '../test-support/retention-fixtures';
import { searchList } from '../test-support/search';

// Las tablas anchas de Compras, Activos, Finanzas y Documentos en el celular (29/12/2026): filas
// que se abren con los mismos datos y las mismas acciones que la tabla.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/app',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const CODES: readonly PermissionCode[] = [
  'purchase.read',
  'purchase.request.create',
  'purchase.order.issue',
  'purchase.travel.approve',
  'asset.read',
  'asset.manage',
  'asset.assign',
  'finance.ledger.read',
  'finance.expense.approve',
  'finance.period.close',
  'finance.export',
];

function serve(): void {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(CODES)),
    'GET /v1/purchase-requests/options': () => json(OPTIONS),
    'GET /v1/purchase-requests': () =>
      json({ data: [{ ...REQUEST, status: 'approved', quotes: [QUOTE] }] }),
    'GET /v1/purchase-orders': () => json({ data: [{ ...ORDER, receipts: [RECEIPT] }] }),
    'GET /v1/supplier-evaluations': () => json({ data: [EVALUATION] }),
    'GET /v1/travel-requests': () => json({ data: [TRAVEL] }),
    'GET /v1/assets': () => json({ data: [ASSET, ASSIGNED] }),
    'GET /v1/asset-maintenance': () => json({ data: [MAINTENANCE] }),
    'GET /v1/finance/options': () => json(LEDGER_OPTIONS),
    'GET /v1/finance/expenses': () => json({ data: [EXPENSE] }),
    'GET /v1/finance/petty-cash': () => json(PETTY_CASH),
    'GET /v1/finance/periods': () => json(PERIODS),
    'GET /v1/finance/exports': () => json(BATCHES),
  });
}

const MASTER_ENTRY = {
  document_id: DOCUMENT_ID,
  code: 'PR-SGC-001',
  title: 'Control de documentos',
  doc_type: 'PR',
  doc_type_label: 'Procedimiento',
  process: { id: PROCESS_ID, code: 'SGC', name: 'Gestión de la Calidad' },
  version_label: '03',
  effective_date: '2025-03-15',
  status: 'current',
  owner_position: 'Coordinador de Calidad',
};

interface Case {
  readonly panel: JSX.Element;
  readonly list: string;
  /** Datos y botones que la fila abierta debe conservar. */
  readonly texts: readonly string[];
  readonly serve?: () => unknown;
  /** Buscador de los listados que solo muestran lo que se consulta. */
  readonly search?: string;
}

const CASES: readonly Case[] = [
  {
    panel: <RequestsPanel />,
    list: 'Solicitudes de compra',
    texts: [
      'Centro de costo',
      '$ 5.000.000',
      '2 cotizaciones',
      'Tramo medio',
      'Ir al cuadro comparativo',
    ],
  },
  {
    panel: <ComparisonPanel />,
    list: `Cotizaciones de ${REQUEST.code}`,
    texts: ['Elegir', 'Quitar'],
  },
  {
    panel: <OrdersPanel />,
    list: 'Órdenes de compra',
    texts: ['Solicitud', 'SC-2026-0001', '$ 4.800.000', '10/11/2026'],
  },
  {
    panel: <ReceiptsPanel />,
    list: 'Recepciones',
    texts: ['No conforme', 'Laura Compras', 'Llegaron dos sillas menos'],
  },
  {
    panel: <EvaluationsPanel />,
    list: 'Evaluaciones de proveedores',
    texts: ['Calidad 5 · Cumplimiento 4 · Precio 4 · Servicio 4', 'Puntaje', '4,25'],
  },
  {
    panel: <TravelPanel />,
    list: 'Viajes',
    texts: ['Visita de seguimiento de prueba', '$ 500.000', 'Legalizar'],
  },
  {
    panel: <AssetsPanel />,
    list: 'Activos',
    texts: [
      '$ 3.600.000',
      '$ 2.700.000',
      'Responsable',
      'Asignar',
      'Programar mantenimiento',
      'Ver historial',
    ],
  },
  {
    panel: <MaintenancePanel />,
    list: 'Mantenimientos',
    texts: ['Costo', 'Registrar como hecho', 'Quitar'],
  },
  {
    panel: <ExpensesPanel />,
    list: 'Gastos',
    texts: ['CC-DEV', 'Abrir soporte', 'Aprobar', 'Rechazar'],
  },
  {
    panel: <PettyCashPanel />,
    list: 'Movimientos de la caja menor',
    texts: ['04/11/2026', '$ 450.000', 'CC-DEV · Transporte'],
  },
  {
    panel: <ClosingPanel />,
    list: 'Lotes exportados con sus totales',
    texts: ['Movimientos', 'Definitivo', '$ 450.000'],
  },
  {
    panel: <MasterList />,
    search: 'Buscar por código o nombre',
    list: 'Listado Maestro',
    texts: ['Coordinador de Calidad'],
    serve: () =>
      serveDocuments(QUALITY_SGC, {
        'GET /v1/master-list': () => json({ data: [MASTER_ENTRY], total: 1 }),
      }),
  },
  {
    panel: <RetentionRules />,
    list: 'Tabla de retención',
    texts: ['Editar'],
    serve: () =>
      serveDocuments(RETENTION_QUALITY, {
        'GET /v1/retention-rules': () => json({ data: [ruleOf()], unassigned_documents: 0 }),
      }),
  },
  {
    panel: <RecordDetail id={RECORD_ID} />,
    list: 'Compromisos',
    texts: ['Enviar cronograma', '20/10/2026'],
    serve: () =>
      serveForms(FORM_READER, { [`GET /v1/form-records/${RECORD_ID}`]: () => json(COMPLETED) }),
  },
];

describe('las tablas de Compras, Finanzas y Documentos en el celular', () => {
  it.each(CASES)('$list: la fila abierta conserva datos y acciones', async (item) => {
    (item.serve ?? serve)();
    renderWithApi(<Screen>{item.panel}</Screen>);
    if (item.search !== undefined) await searchList(item.search, 'control');
    const list = await screen.findByRole('list', { name: item.list });
    expect(screen.queryByRole('table')).toBeNull();
    const [row] = within(list).queryAllByRole('button', { expanded: false });
    if (row !== undefined) await userEvent.click(row);
    for (const text of item.texts) {
      expect(within(list).getAllByText(text)[0]).toBeVisible();
    }
  });
});
