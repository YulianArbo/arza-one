import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRecordTab, openRow } from '../../test-support/hr-fixtures';
import { bogotaToday } from '../crm/labels';
import { PLAN_ITEM } from '../sst/sst-fixtures';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import {
  BREAK_ID,
  DRAFT,
  FOLLOW_UP,
  PROGRAM,
  RECORD,
  STANDING,
  SUMMARY,
  TYPES,
} from './break-fixtures';
import { SstBreaks } from './sst-breaks';
import { previousMonth } from './sst-breaks-evidence';

// Seguridad y salud › Pausas activas (B53): control, material, programa y ajustes pedidos.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst/sst/pausas-activas',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const SST: readonly PermissionCode[] = ['sst.read', 'sst.break.manage', 'sst.plan.manage'];
const BASE = '/v1/sst/breaks';

function serve(routes: object = {}, codes = SST): SentRequest[] {
  return serveSst(
    {
      [`GET ${BASE}`]: () => json({ data: [RECORD] }),
      [`GET ${BASE}/summary`]: () => json(SUMMARY),
      [`GET ${BASE}/follow-up`]: () => json(FOLLOW_UP),
      [`GET ${BASE}/programs`]: () => json({ data: [PROGRAM] }),
      [`GET ${BASE}/materials`]: () =>
        json({ data: [DRAFT, { ...DRAFT, ...STANDING, status: 'published' }] }),
      'GET /v1/catalogs/sst_break_types': () => json(TYPES),
      ...routes,
    },
    codes,
  );
}

it('el control muestra las cifras, quién falta y busca en el registro', async () => {
  serve();
  show(<SstBreaks />);
  expect(await screen.findByText('34 de 40 pausas')).toBeInTheDocument();
  const people = await screen.findByRole('list', { name: 'Avance por persona' });
  expect(within(people).getByText('Falta')).toBeInTheDocument();
  expect(within(people).getByText('Al día')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Buscar'), 'nadie');
  expect(screen.getByText('Ninguna pausa coincide con la búsqueda.')).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText('Buscar'));
  await userEvent.type(screen.getByLabelText('Buscar'), 'análista');
  expect(screen.getByText('Ninguna pausa coincide con la búsqueda.')).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText('Buscar'));
  await userEvent.type(screen.getByLabelText('Buscar'), '1000000001');
  expect(screen.getByRole('list', { name: 'Registro de pausas' })).toBeInTheDocument();
});

it('anula una pausa con motivo y la versión que vio', async () => {
  const sent = serve({ [`POST ${BASE}/${RECORD.id}/actions/void`]: noContent });
  show(<SstBreaks />);
  await openRow(RECORD.activity);
  const dialog = await openDialog('Anular la pausa de Ana Prueba');
  await userEvent.type(within(dialog).getByLabelText('Por qué se anula'), 'Se marcó dos veces.');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Anular la pausa' }));
  expect(sentTo(sent, '/actions/void')?.body).toEqual({ reason: 'Se marcó dos veces.' });
  expect(sentTo(sent, '/actions/void')?.headers['If-Match']).toContain('2');
});

it('usa el mes terminado como evidencia de una actividad pendiente del plan', async () => {
  const compliance = {
    total: 1,
    done: 0,
    due_to_date: 0,
    done_of_due: 0,
    year_percent: 0,
    to_date_percent: 100,
  };
  const item = { ...PLAN_ITEM, done_on: null, evidence_file_id: null, version: 7 };
  const sent = serve({
    'GET /v1/sst/work-plan': () => json({ year: 2026, compliance, data: [item] }),
    [`POST ${BASE}/actions/attach-evidence`]: noContent,
  });
  show(<SstBreaks />);
  const dialog = await openDialog('Usar como evidencia');
  await userEvent.selectOptions(
    await within(dialog).findByLabelText('Actividad del plan'),
    item.id,
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar evidencia' }));
  const today = bogotaToday();
  expect(sentTo(sent, '/attach-evidence')?.body).toEqual({
    period: previousMonth(today),
    done_on: today,
    work_plan_item_id: item.id,
  });
  expect(sentTo(sent, '/attach-evidence')?.headers['If-Match']).toContain('7');
});

it('sin permiso del plan no ofrece usar el registro como evidencia', async () => {
  serve({}, ['sst.read', 'sst.break.manage']);
  show(<SstBreaks />);
  expect(await screen.findByRole('button', { name: 'Exportar a Excel' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Usar como evidencia' })).not.toBeInTheDocument();
});

it('crea material con sus pasos y publica un borrador', async () => {
  const sent = serve({
    [`POST ${BASE}/materials`]: () => json({ id: BREAK_ID(50) }, 201),
    [`POST ${BASE}/materials/${DRAFT.id}/actions/publish`]: noContent,
  });
  show(<SstBreaks />);
  await openRecordTab('Material');
  const dialog = await openDialog('Crear material');
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.type(field('Título'), 'Descanso visual');
  await vi.waitFor(() => userEvent.selectOptions(field('Tipo de pausa'), 'CUELLO'));
  await userEvent.type(field('Fuente o autor'), 'Equipo de SST');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Agregar paso' }));
  await userEvent.type(field('Qué hacer'), 'Mire lejos');
  await userEvent.selectOptions(field('Movimiento de la figura'), 'far');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  expect(sentTo(sent, '/materials')?.body).toEqual({
    title: 'Descanso visual',
    type: 'CUELLO',
    minutes: 5,
    posture: 'sitting',
    with_music: false,
    source: 'Equipo de SST',
    video_url: null,
    file_id: null,
    steps: [{ title: 'Mire lejos', detail: null, movement: 'far' }],
  });
  await openRow(DRAFT.title);
  await userEvent.click(screen.getByRole('button', { name: `Publicar ${DRAFT.title}` }));
  expect(sentTo(sent, '/actions/publish')?.headers['If-Match']).toContain('3');
});

it('al editar conserva el archivo que ya tenía', async () => {
  const item = { ...DRAFT, has_file: true, file_id: BREAK_ID(51) };
  const sent = serve({
    [`GET ${BASE}/materials`]: () => json({ data: [item] }),
    [`PATCH ${BASE}/materials/${item.id}`]: noContent,
  });
  show(<SstBreaks />);
  await openRecordTab('Material');
  await openRow(item.title);
  const dialog = await openDialog(`Editar ${item.title}`);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  expect(sentTo(sent, item.id)?.body).toMatchObject({ file_id: item.file_id, steps: item.steps });
});

it('cambia el programa: solo pide las horas de las pausas escogidas', async () => {
  const sent = serve({ [`POST ${BASE}/programs`]: () => json({ id: BREAK_ID(52) }, 201) });
  show(<SstBreaks />);
  await openRecordTab('Programa');
  const dialog = await openDialog('Cambiar programa');
  expect(within(dialog).queryByLabelText('Hora sugerida de la pausa 3')).not.toBeInTheDocument();
  await userEvent.selectOptions(within(dialog).getByLabelText('Pausas por día'), '1');
  expect(within(dialog).queryByLabelText('Hora sugerida de la pausa 2')).not.toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar programa' }));
  expect(sentTo(sent, '/programs')?.body).toEqual({
    pauses_per_day: 1,
    min_minutes: 5,
    suggested_times: ['10:00'],
    days: [1, 2, 3, 4, 5],
    reminder: true,
    valid_from: bogotaToday(),
  });
});

it('asigna una rutina publicada a quien pidió otra', async () => {
  const item = {
    id: BREAK_ID(53),
    employee: RECORD.employee,
    requested_at: '2026-12-30T15:00:00.000Z',
    avoid: [{ code: 'CUELLO', label: 'Mover el cuello' }],
    routine: null,
    attended: false,
    version: 4,
  };
  const sent = serve({
    [`POST ${BASE}/adjustments/read`]: () => json({ data: [item] }),
    [`POST ${BASE}/adjustments/${item.id}/actions/assign`]: noContent,
  });
  show(<SstBreaks />);
  await openRecordTab('Ajustes pedidos');
  await openRow('Ana Prueba');
  expect(screen.getByText('Prefiere evitar: Mover el cuello.')).toBeInTheDocument();
  const dialog = await openDialog('Asignar rutina a Ana Prueba');
  const routine = within(dialog).getByLabelText('Rutina publicada');
  expect(within(routine).queryByRole('option', { name: DRAFT.title })).not.toBeInTheDocument();
  await userEvent.selectOptions(routine, STANDING.id);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Asignar rutina' }));
  expect(sentTo(sent, '/actions/assign')?.body).toEqual({ material_id: STANDING.id });
});
