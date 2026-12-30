import type { PermissionCode, PositionHistory } from '@arza/contracts';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  noContent,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { openRecordTab, openRow } from '../../test-support/hr-fixtures';
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeePanel } from './employee-panel';
import { EMPLOYEE_ID, employeeDetail } from './hr-fixtures';

// Cargos del colaborador (B51, E1): historial, revisión de la migración, asignación con la versión
// de la ficha y terminación de un cargo adicional.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'hr.file.read',
  'hr.vacancy.manage',
];
const EXTRA_ID = '01999a00-0000-7000-8000-0000000fd301';
const OTHER_POSITION = '01999a00-0000-7000-8000-0000000fd302';
const POSITION_ID = '01999a00-0000-7000-8000-0000000fd204';

function history(review: PositionHistory['review'] = null): PositionHistory {
  return {
    data: [
      {
        id: EXTRA_ID,
        position: { id: OTHER_POSITION, name: 'Brigadista' },
        kind: 'additional',
        starts_on: '2026-11-01',
        ends_on: null,
        reason: 'Brigada de emergencias',
        end_reason: null,
        current: true,
        version: 2,
      },
      {
        id: '01999a00-0000-7000-8000-0000000fd303',
        position: { id: POSITION_ID, name: 'Analista de pruebas' },
        kind: 'primary',
        starts_on: '2026-01-01',
        ends_on: null,
        reason: 'Registro de la ficha',
        end_reason: null,
        current: true,
        version: 1,
      },
    ],
    review,
  };
}

function serve(
  permissions: readonly PermissionCode[],
  positions: PositionHistory,
  extra: object = {},
): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    ['GET ' + PATH + '/change-requests']: () => json({ data: [] }),
    ['GET ' + PATH + '/certificates']: () => json({ data: [] }),
    ['GET ' + PATH + '/positions']: () => json(positions),
    'GET /v1/hr/vacancies/positions': () =>
      json({ data: [{ id: OTHER_POSITION, name: 'Brigadista' }] }),
    ['GET ' + PATH]: () => json(employeeDetail({ status: 'active' })),
    ...extra,
  });
}

async function show(tab = 'Contrato y otrosíes'): Promise<void> {
  renderWithApi(
    <Screen>
      <EmployeePanel id={EMPLOYEE_ID} />
    </Screen>,
  );
  await openRecordTab(tab);
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('muestra el historial y asigna un cargo con la versión de la ficha', async () => {
  const sent = serve(HR, history(), {
    [`POST ${PATH}/positions`]: () => json({ id: EXTRA_ID }, 201),
  });
  await show();
  expect(await screen.findByText('Brigadista')).toBeInTheDocument();
  await openRow('Brigadista');
  expect(screen.getByText(/Motivo: Brigada de emergencias/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Asignar cargo' }));
  await userEvent.selectOptions(await screen.findByLabelText('Cargo'), OTHER_POSITION);
  await userEvent.selectOptions(screen.getByLabelText('Tipo de cargo'), 'additional');
  await userEvent.type(screen.getByLabelText('Motivo'), 'Apoyo al comité');
  await userEvent.click(screen.getByRole('button', { name: 'Asignar cargo' }));
  await vi.waitFor(() => {
    const request = sentTo(sent, '/positions');
    expect(request?.headers['If-Match']).toBe('"4"');
    expect(request?.body).toMatchObject({ kind: 'additional', reason: 'Apoyo al comité' });
  });
});

it('termina un cargo adicional y confirma el cargo que dejó la migración', async () => {
  const review = { id: '01999a00-0000-7000-8000-0000000fd304', account_position: null, version: 1 };
  const sent = serve(HR, history(review), {
    [`POST ${PATH}/positions/${EXTRA_ID}/actions/end`]: () => noContent(),
    [`POST ${PATH}/position-review/actions/confirm`]: () => noContent(),
  });
  await show();
  expect(await screen.findByText(/Cargo por confirmar/)).toHaveTextContent('sin cargo');
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar el cargo de la ficha' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/position-review/actions/confirm')?.headers['If-Match']).toBe('"1"');
  });
  await openRow('Brigadista');
  await userEvent.click(screen.getByRole('button', { name: 'Terminar cargo' }));
  await userEvent.type(await screen.findByLabelText('Motivo'), 'Fin de la brigada');
  await userEvent.click(screen.getByRole('button', { name: 'Terminar cargo' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, `/${EXTRA_ID}/actions/end`)?.headers['If-Match']).toBe('"2"');
  });
});

it('quien solo consulta ve los cargos sin acciones', async () => {
  serve(['hr.employee.read'], history());
  await show();
  expect(await screen.findByText('Brigadista')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Asignar cargo' })).toBeNull();
  await openRow('Brigadista');
  expect(screen.queryByRole('button', { name: 'Terminar cargo' })).toBeNull();
});

const RUT = 'RUT actualizado, cuando el cargo o la vinculación lo requiera';
const EXTRAS = {
  key: 'hr_file_extra_items',
  name: 'Soportes adicionales del expediente',
  description: null,
  item_count: 2,
  items: [
    {
      id: '01999a00-0000-7000-8000-0000000fd305',
      code: 'TARJETA_PROFESIONAL',
      label: 'Tarjeta profesional',
      sort_order: 10,
      is_active: true,
      version: 1,
    },
    {
      id: '01999a00-0000-7000-8000-0000000fd306',
      code: 'RETIRADO',
      label: 'Soporte retirado',
      sort_order: 20,
      is_active: false,
      version: 1,
    },
  ],
};

it('define los soportes del cargo y exige justificar lo que no aplica', async () => {
  const path = `/v1/hr/positions/${OTHER_POSITION}/file-requirements`;
  const sent = serve(HR, history(), {
    ['GET ' + path]: () => json({ not_applicable: [], additional: [] }),
    ['PUT ' + path]: () => noContent(),
    'GET /v1/catalogs/hr_file_extra_items': () => json(EXTRAS),
  });
  await show();
  await openRow('Brigadista');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Soportes del expediente del cargo Brigadista' }),
  );
  await userEvent.click(await screen.findByLabelText(`2. ${RUT}: no aplica`));
  expect(screen.queryByLabelText('Soporte retirado')).toBeNull();
  await userEvent.click(await screen.findByLabelText('Tarjeta profesional'));
  await userEvent.click(screen.getByRole('button', { name: 'Guardar soportes' }));
  expect(await screen.findByText(/Justifique cada ítem/)).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Justificación'), 'El cargo no factura');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar soportes' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/file-requirements')?.body).toEqual({
      not_applicable: [{ item: 'rut', justification: 'El cargo no factura' }],
      additional: ['TARJETA_PROFESIONAL'],
    });
  });
});

it('indica la sede de trabajo con la versión de la ficha', async () => {
  const siteId = '01999a00-0000-7000-8000-0000000fd401';
  const site = { name: 'Sede norte', city: 'Bogotá', address: 'Calle 1', is_main: true };
  const sent = serve(HR, history(), {
    'GET /v1/sites': () => json({ data: [{ id: siteId, ...site, is_active: true, version: 1 }] }),
    [`PUT ${PATH}/site`]: () => noContent(),
  });
  await show();
  expect(await screen.findByText('Sin indicar (le aplican todas las sedes)')).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Cambiar sede' }));
  await userEvent.selectOptions(await screen.findByLabelText('Sede'), siteId);
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => {
    const request = sentTo(sent, '/site');
    expect(request?.headers['If-Match']).toBe('"4"');
    expect(request?.body).toEqual({ site_id: siteId });
  });
});

it('quien solo consulta ve la sede pero no la cambia', async () => {
  serve(['hr.employee.read'], history());
  await show();
  expect(await screen.findByText('Sin indicar (le aplican todas las sedes)')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cambiar sede' })).not.toBeInTheDocument();
});

it('permite quitar la sede asignada sin ofrecer sedes inactivas', async () => {
  const site = { id: '01999a00-0000-7000-8000-0000000fd401', name: 'Sede norte' };
  const inactive = { id: '01999a00-0000-7000-8000-0000000fd402', name: 'Sede cerrada' };
  const record = { city: 'Bogotá', address: 'Calle 1', is_main: false, version: 1 };
  const detail = employeeDetail({ status: 'active' });
  const sent = serve(HR, history(), {
    [`GET ${PATH}`]: () => json({ ...detail, employee: { ...detail.employee, site } }),
    'GET /v1/sites': () =>
      json({
        data: [
          { ...site, ...record, is_active: true },
          { ...inactive, ...record, is_active: false },
        ],
      }),
    [`PUT ${PATH}/site`]: () => noContent(),
  });
  await show();
  expect(await screen.findByText(site.name)).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Cambiar sede' }));
  const select = await screen.findByLabelText('Sede');
  expect(await screen.findByRole('option', { name: site.name })).toBeInTheDocument();
  expect(select).toHaveValue(site.id);
  expect(screen.queryByRole('option', { name: inactive.name })).toBeNull();
  await userEvent.selectOptions(select, '');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => {
    const request = sentTo(sent, '/site');
    expect(request?.headers['If-Match']).toBe('"4"');
    expect(request?.body).toEqual({ site_id: null });
  });
});
