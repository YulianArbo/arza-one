import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccessReviewPanel } from '../features/administration/access-review';
import { DelegationsPanel } from '../features/administration/delegations-panel';
import { AuditEvents } from '../features/audit/audit-events';
import {
  EVALUATED,
  REQUIREMENT,
  SCORECARD as SCORECARD_DATA,
} from '../features/direction/direction-fixtures';
import { Normograma } from '../features/direction/direction-normograma';
import { Scorecard } from '../features/direction/direction-scorecard';
import { PositionsSection } from '../features/organization/positions-section';
import { UnitsSection } from '../features/organization/units-section';
import { ActivitiesPanel } from '../features/privacy/activities-panel';
import { ConsentsPanel } from '../features/privacy/consents-panel';
import { IncidentsPanel } from '../features/privacy/incidents-panel';
import { ProcessorsPanel } from '../features/privacy/processors-panel';
import { RequestsPanel } from '../features/privacy/requests-panel';
import { IN_PROGRESS, INDICATOR, MEASUREMENTS } from '../features/quality/quality-b39-fixtures';
import { QualityAuditDetail } from '../features/quality/quality-audit-detail';
import { QualityIndicatorDetail } from '../features/quality/quality-indicator-detail';
import { QualityIndicators } from '../features/quality/quality-indicators';
import { ME_ID, summary } from '../test-support/admin-fixtures';
import { POSITIONS, Screen, UNITS } from '../test-support/core-fixtures';
import { json, renderWithApi } from '../test-support/fake-api';
import { permissionsOf } from '../test-support/party-fixtures';
import { servePrivacy } from '../test-support/privacy-fixtures';
import { incidentDetail, requestSummary } from '../test-support/privacy-request-fixtures';
import { searchList } from '../test-support/search';

// Las tablas anchas de Calidad, Dirección, Privacidad, Administración y Auditoría en el celular
// (29/12/2026): filas que se abren con los mismos datos y las mismas acciones que la tabla.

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
  'qms.read',
  'qms.audit.plan',
  'qms.audit.execute',
  'qms.legal.manage',
  'privacy.request.manage',
  'privacy.incident.manage',
  'privacy.activity.manage',
  'privacy.processor.manage',
  'privacy.consent.read',
  'iam.access_review.read',
  'iam.delegation.manage',
  'audit.event.read',
];

const ANA = { id: ME_ID, email: 'ana@demo-uno.test', display_name: 'Ana Pérez' };
const EVENT = {
  id: '01999a00-0000-7000-8000-00000000e101',
  seq: 42,
  occurred_at: '2026-10-09T20:15:00.000Z',
  actor: { ...ANA, kind: 'user', account_number: 'U-0001' },
  action: 'iam.role.update',
  entity_type: 'iam_role',
  entity_id: '01999a00-0000-7000-8000-00000000c002',
  result: 'success',
  changes: { name: { from: 'Apoyo', to: 'Apoyo comercial' } },
  ip: '203.0.113.7',
  correlation_id: null,
  hash: 'a'.repeat(64),
};
const DELEGATION = {
  id: '01999a00-0000-7000-8000-00000000f001',
  from_user: ANA,
  to_user: { ...ANA, id: '01999a00-0000-7000-8000-00000000a002', display_name: 'Luis Gómez' },
  starts_at: '2026-10-10T05:00:00.000Z',
  ends_at: '2026-10-20T04:59:59.000Z',
  permissions: ['finance.expense.approve'],
  reason: 'Vacaciones',
  status: 'active',
  created_at: '2026-10-09T15:00:00.000Z',
};
const REVIEW = {
  generated_at: '2026-10-09T15:00:00.000Z',
  unused_days: 60,
  totals: { users: 1, active: 1, unused: 1, without_roles: 0, without_second_factor: 0 },
  users: [{ ...summary(), unused: true, second_factor: true }],
};

function serve(): void {
  servePrivacy(permissionsOf(CODES), {
    'GET /v1/privacy-requests': () => json({ data: [requestSummary()], next_cursor: null }),
    'GET /v1/privacy-incidents': () => json({ data: [incidentDetail()] }),
    'GET /v1/access-review': () => json(REVIEW),
    'GET /v1/delegations': () => json({ data: [DELEGATION] }),
    'GET /v1/users': () => json({ data: [], next_cursor: null }),
    'GET /v1/audit-events': () => json({ data: [EVENT], next_cursor: null }),
    'GET /v1/documents/positions': () => json({ data: [] }),
    'GET /v1/qms/people': () => json({ data: [] }),
    'GET /v1/org-units': () => json(UNITS),
    'GET /v1/qms/legal-requirements': () =>
      json({ data: [REQUIREMENT, EVALUATED], current_period: 'S2 2026' }),
    'GET /v1/dashboards/scorecard/data': () => json(SCORECARD_DATA),
    'GET /v1/qms/indicators': () => json({ data: [INDICATOR] }),
    [`GET /v1/qms/indicators/${INDICATOR.id}/series`]: () =>
      json({ indicator: INDICATOR, data: MEASUREMENTS }),
    [`GET /v1/qms/audits/${IN_PROGRESS.id}`]: () => json({ audit: IN_PROGRESS, findings: [] }),
  });
}

const LISTS = { units: UNITS.data, positions: POSITIONS.data } as Parameters<
  typeof UnitsSection
>[0]['lists'];

/** La pantalla, su lista y lo que la fila abierta debe conservar. */
const CASES: readonly (readonly [string, JSX.Element, readonly string[]])[] = [
  ['Matriz de indicadores', <QualityIndicators key="a" />, ['Meta', 'Baja', 'Ver IND-001']],
  ['Mediciones', <QualityIndicatorDetail key="b" id={INDICATOR.id} />, ['Análisis', 'Registró']],
  [
    'Lista de chequeo',
    <QualityAuditDetail key="c" id={IN_PROGRESS.id} />,
    ['ISO 9001 8.7', 'Sin registro en octubre'],
  ],
  ['Normograma', <Normograma key="d" />, ['Autorización previa del titular.', 'Proceso']],
  ['Indicadores de OBJ-001', <Scorecard key="e" />, ['Meta', 'SAC · Servicio']],
  [
    'Solicitudes de titulares, las más recientes primero',
    <RequestsPanel key="f" />,
    ['Recibida', 'Fecha límite', 'Abrir la solicitud'],
  ],
  [
    'Incidentes con datos personales, los más recientes primero',
    <IncidentsPanel key="g" />,
    ['Afectados', 'Reporte a la SIC', 'Abrir el incidente'],
  ],
  [
    'Registro de actividades de tratamiento',
    <ActivitiesPanel key="h" />,
    ['Gestión de clientes', 'Conservación', 'Editar'],
  ],
  ['Encargados del tratamiento', <ProcessorsPanel key="i" />, ['Nube Andina S.A.S.', 'País']],
  [
    'Autorizaciones de tratamiento, las más recientes primero',
    <ConsentsPanel key="j" />,
    ['Texto aceptado', 'Finalidades'],
  ],
  ['Cuentas por revisar', <AccessReviewPanel key="k" />, ['Segundo factor', 'Último ingreso']],
  ['Delegaciones', <DelegationsPanel key="l" />, ['Vacaciones']],
  [
    'Tabla de procesos y áreas',
    <UnitsSection key="m" lists={LISTS} canManage />,
    ['Líder', 'Director General', 'Editar', 'Eliminar'],
  ],
  [
    'Tabla de cargos',
    <PositionsSection key="n" lists={LISTS} canManage />,
    ['Reporta a', 'Editar', 'Eliminar'],
  ],
];

describe('las tablas de Calidad, Privacidad y Administración en el celular', () => {
  it.each(CASES)('%s: la fila abierta conserva datos y acciones', async (name, panel, texts) => {
    serve();
    renderWithApi(<Screen>{panel}</Screen>);
    const list = await screen.findByRole('list', { name });
    expect(within(list).queryByRole('table')).toBeNull();
    const [row] = within(list).getAllByRole('button', { expanded: false });
    if (row !== undefined) await userEvent.click(row);
    for (const text of texts) expect(within(list).getAllByText(text)[0]).toBeVisible();
  });

  it('la auditoría muestra en la fila el registro, la dirección y el cambio', async () => {
    serve();
    renderWithApi(
      <Screen>
        <AuditEvents />
      </Screen>,
    );
    await searchList('Acción', 'iam.role');
    await userEvent.click(
      await screen.findByRole('button', { name: /Editó un rol/u, expanded: false }),
    );
    expect(screen.getByText('203.0.113.7')).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
