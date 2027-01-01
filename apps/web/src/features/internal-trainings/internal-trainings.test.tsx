import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { bogotaToday } from '../crm/labels';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import { TrainingDetail } from './training-detail';
import {
  AREAS,
  DRAFT,
  DRAFT_DETAIL,
  OPTIONS,
  PEOPLE,
  PUBLISHED,
  PUBLISHED_DETAIL,
  SESSION_DETAIL,
  TRAINING_ID,
} from './training-fixtures';
import { TrainingLoads } from './training-loads';

// Capacitaciones internas (B53): lo que hace quien las carga.

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/mi-espacio/capacitaciones-internas',
  useRouter: () => ({ push, replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

const BASE = '/v1/hr/internal-trainings';

function serve(routes: object = {}): SentRequest[] {
  return serveSst(
    {
      [`GET ${BASE}`]: () => json({ data: [DRAFT, PUBLISHED] }),
      [`GET ${BASE}/audience`]: () => json(OPTIONS),
      [`GET ${BASE}/people`]: () => json({ data: PEOPLE }),
      [`GET ${BASE}/areas`]: () => json({ data: AREAS }),
      ...routes,
    },
    ['hr.employee.read'],
  );
}

/** Abre el detalle de una capacitación con la API ficticia. */
function open(training: typeof DRAFT_DETAIL, routes: object = {}): SentRequest[] {
  const sent = serve({ [`GET ${BASE}/${training.id}`]: () => json(training), ...routes });
  show(<TrainingDetail id={training.id} />);
  return sent;
}

async function startLoading() {
  show(<TrainingLoads />);
  return within(await openDialog('Cargar capacitación'));
}

it('carga un borrador para un área y abre su pantalla', async () => {
  const sent = serve({ [`POST ${BASE}`]: () => json({ id: DRAFT.id }, 201) });
  const dialog = await startLoading();
  const audience = dialog.getByLabelText(/Para quién/u);
  expect(within(audience).getByText('Mi equipo directo (1 persona)')).toBeInTheDocument();
  expect(within(audience).getByText('Toda la compañía (40 personas)')).toBeInTheDocument();
  expect(dialog.getByText(/no le llega a nadie: Compras de prueba/u)).toBeInTheDocument();
  await userEvent.type(dialog.getByLabelText(/^Título/u), 'Caja menor');
  await userEvent.type(dialog.getByLabelText(/De qué trata/u), 'Cómo se cuadra.');
  await userEvent.selectOptions(audience, 'area');
  await userEvent.selectOptions(dialog.getByLabelText(/Cómo se hace/u), 'self_paced');
  await userEvent.type(dialog.getByLabelText(/^Plazo/u), '2099-02-10');
  await userEvent.selectOptions(dialog.getByLabelText(/obligatoria/u), 'yes');
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar borrador' }));
  expect(dialog.getAllByText(/Escoja el área\./u).length).toBeGreaterThan(0);
  expect(sentTo(sent, BASE)).toBeUndefined();
  await userEvent.selectOptions(dialog.getByLabelText(/^Área/u), OPTIONS.areas[0]?.id ?? '');
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar borrador' }));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledWith(`/app/mi-espacio/capacitaciones-internas/${DRAFT.id}`);
  });
  expect(sentTo(sent, BASE)?.body).toMatchObject({
    audience: 'area',
    area_id: OPTIONS.areas[0]?.id,
    employee_ids: [],
    hours: 1,
    mandatory: true,
    counts_for_sst: false,
    due_on: '2099-02-10',
    scheduled_on: null,
  });
});

it('sin llenar, dice en español qué falta en cada campo', async () => {
  serve();
  const dialog = await startLoading();
  await userEvent.clear(dialog.getByLabelText(/^Duración/u));
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar borrador' }));
  expect(dialog.getAllByText(/Escoja una opción\./u).length).toBeGreaterThan(2);
  expect(dialog.getAllByText(/Escriba entre 3 y/u).length).toBeGreaterThan(1);
  expect(dialog.getAllByText(/Escriba la duración\./u).length).toBeGreaterThan(0);
  expect(dialog.queryByText(/Invalid|Too small/u)).not.toBeInTheDocument();
});

it('con fecha y hora, para personas escogidas', async () => {
  const sent = serve({ [`POST ${BASE}`]: () => json({ id: DRAFT.id }, 201) });
  const dialog = await startLoading();
  await userEvent.type(dialog.getByLabelText(/^Título/u), 'Sesión');
  await userEvent.type(dialog.getByLabelText(/De qué trata/u), 'Una sesión.');
  await userEvent.selectOptions(dialog.getByLabelText(/Para quién/u), 'people');
  await userEvent.click(dialog.getByLabelText(/Ana Prueba/u));
  await userEvent.selectOptions(dialog.getByLabelText(/Cómo se hace/u), 'scheduled');
  expect(dialog.queryByLabelText(/^Plazo/u)).not.toBeInTheDocument();
  await userEvent.type(dialog.getByLabelText(/^Fecha de la sesión/u), '2099-02-10');
  await userEvent.type(dialog.getByLabelText(/^Hora/u), '14:30');
  await userEvent.type(dialog.getByLabelText(/^Lugar/u), 'Sala uno');
  await userEvent.selectOptions(dialog.getByLabelText(/obligatoria/u), 'no');
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar borrador' }));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalled();
  });
  expect(sentTo(sent, BASE)?.body).toMatchObject({
    employee_ids: [TRAINING_ID(1)],
    mandatory: false,
    due_on: null,
    scheduled_on: '2099-02-10',
    start_time: '14:30',
    place: 'Sala uno',
    meeting_url: null,
  });
});

it('muestra lo cargado, cada persona con su nota y cada área', async () => {
  serve();
  show(<TrainingLoads />);
  await openRow(DRAFT.title);
  expect(screen.getByText(/Les llegaría a 2 personas/u)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: `Continuar borrador: ${DRAFT.title}` })).toHaveAttribute(
    'href',
    `/app/mi-espacio/capacitaciones-internas/${DRAFT.id}`,
  );
  expect(screen.getByText(/1 de 2 terminaron/u)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('tab', { name: 'Por persona' }));
  await openRow('Ana Prueba');
  expect(screen.getByText('Nota: 90 %')).toBeInTheDocument();
  expect(screen.getByText(/Calidad de prueba · La cargó Luis Ejemplo/u)).toBeInTheDocument();
  expect(screen.getByText('Sin capacitaciones')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('tab', { name: 'Por área' }));
  expect(await screen.findByText('1 de 4 terminadas')).toBeInTheDocument();
});

it('quien solo tiene equipo no ve «Por área», y quien no tiene a quién recibe la explicación', async () => {
  const team = { ...OPTIONS, direct: 1, company: null, areas: [], people: [], empty_areas: [] };
  serve({ [`GET ${BASE}/audience`]: () => json(team) });
  const dialog = await startLoading();
  const choices = within(dialog.getByLabelText(/Para quién/u)).getAllByRole('option');
  expect(choices).toHaveLength(3);
  expect(screen.queryByText('Por área')).not.toBeInTheDocument();
});

it('sin equipo ni permiso explica por qué', async () => {
  const error = {
    code: 'FORBIDDEN',
    message: 'No tiene permiso.',
    details: [],
    correlation_id: 'corr-1234',
  };
  serve({ [`GET ${BASE}/audience`]: () => json({ error }, 403) });
  show(<TrainingLoads />);
  expect(await screen.findByText('No tiene a quién cargarle capacitaciones')).toBeInTheDocument();
});

it('en borrador dice qué falta y a cuántas personas les llega', async () => {
  const empty = { ...DRAFT_DETAIL, figures: { ...DRAFT.figures, people: 0 } };
  open(empty);
  expect(await screen.findByText('Para publicar falta', { exact: false })).toHaveTextContent(
    'agregar el material; completar el cuestionario; escoger a quién le llega',
  );
  expect(screen.queryByRole('button', { name: 'Publicar capacitación' })).not.toBeInTheDocument();
  expect(screen.getByText('Aún no hay material.')).toBeInTheDocument();
  expect(screen.getByText(/Lleva 0 de 5 preguntas/u)).toBeInTheDocument();
});

it('con todo listo publica, y al editar conserva las reglas del cuestionario', async () => {
  const path = `${BASE}/${DRAFT.id}`;
  const ready = {
    ...DRAFT_DETAIL,
    questions: 5,
    materials: PUBLISHED_DETAIL.materials,
    version: 7,
  };
  const sent = open(ready, {
    [`POST ${path}/actions/publish`]: noContent,
    [`PATCH ${path}`]: noContent,
  });
  const dialog = within(await openDialog(`Editar ${ready.title}`));
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, path)?.body).toMatchObject({ audience: 'team', quiz: ready.quiz });
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Publicar capacitación' }));
  await userEvent.click(screen.getByRole('button', { name: 'Sí, publicar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/publish')?.headers['If-Match']).toContain('7');
  });
});

it('agrega un enlace como material y quita otro con confirmación', async () => {
  const path = `${BASE}/${PUBLISHED.id}/materials`;
  const [video] = PUBLISHED_DETAIL.materials;
  const sent = open(PUBLISHED_DETAIL, {
    [`POST ${path}`]: () => json({ id: TRAINING_ID(22) }, 201),
    [`DELETE ${path}/${video?.id ?? ''}`]: noContent,
  });
  const dialog = within(await openDialog('Agregar material'));
  await userEvent.type(dialog.getByLabelText(/^Nombre/u), 'Otro video');
  await userEvent.click(dialog.getByRole('button', { name: 'Agregar' }));
  expect(dialog.getAllByText(/Adjunte un archivo o escriba un enlace/u).length).toBeGreaterThan(1);
  await userEvent.type(dialog.getByLabelText(/^Enlace/u), 'https://videos.test/2');
  await userEvent.click(dialog.getByRole('button', { name: 'Agregar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/materials')?.body).toEqual({
      title: 'Otro video',
      url: 'https://videos.test/2',
      file_id: null,
    });
  });
  await openRow('Video de prueba');
  expect(screen.getByRole('link', { name: /Abrir enlace/u })).toHaveAttribute('target', '_blank');
  await userEvent.click(screen.getByRole('button', { name: 'Quitar Video de prueba' }));
  await userEvent.click(screen.getByRole('button', { name: 'Sí, quitar' }));
  await vi.waitFor(() => {
    expect(sent.some(({ method }) => method === 'DELETE')).toBe(true);
  });
});

it('publicada, el último material no se puede quitar', async () => {
  open({ ...PUBLISHED_DETAIL, materials: PUBLISHED_DETAIL.materials.slice(1) });
  await openRow('Guía de prueba');
  expect(screen.getByRole('button', { name: /^Abrir archivo/u })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Quitar/u })).not.toBeInTheDocument();
});

it('recuerda a quienes faltan, filtra a las personas y cierra', async () => {
  const path = `${BASE}/${PUBLISHED.id}/actions`;
  const sent = open(PUBLISHED_DETAIL, {
    [`POST ${path}/remind`]: noContent,
    [`POST ${path}/close`]: noContent,
  });
  expect(await screen.findByText('Nota: 90 % · 05/01/2027')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Qué personas quiere ver'), 'missing');
  expect(screen.queryByText('Ana Prueba')).not.toBeInTheDocument();
  expect(screen.getByText(/Abrió 0 de 2 materiales/u)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Recordar a quienes faltan' }));
  await userEvent.click(screen.getByRole('button', { name: /^Cerrar capacitación/u }));
  expect(screen.getByText(/no han terminado: 1\./u)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Sí, cerrar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/close')).toBeDefined();
  });
  expect(sentTo(sent, '/remind')?.headers['If-Match']).toContain('3');
});

it('ya recordó hoy: lo dice en vez del botón', async () => {
  open({ ...PUBLISHED_DETAIL, last_reminded_on: bogotaToday() });
  expect(await screen.findByText('Hoy ya les recordó a quienes faltan.')).toBeInTheDocument();
});

it('la asistencia pide el soporte antes de enviarse', async () => {
  const people = SESSION_DETAIL.people.map((person, index) => ({
    ...person,
    attended: index === 0,
  }));
  const sent = open({ ...SESSION_DETAIL, people, has_evidence: true });
  const dialog = within(await openDialog('Corregir asistencia'));
  expect(dialog.getByLabelText(/Ana Prueba/u)).toBeChecked();
  expect(dialog.getByLabelText(/Luis Ejemplo/u)).not.toBeChecked();
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar asistencia' }));
  expect(dialog.getAllByText(/Adjunte el soporte de la sesión/u).length).toBeGreaterThan(0);
  expect(sentTo(sent, '/attendance')).toBeUndefined();
});

it('antes de la sesión no se registra asistencia', async () => {
  const everyone = { people: 2, approved: 2, in_progress: 0, pending: 0 };
  open({ ...SESSION_DETAIL, scheduled_on: '2099-01-01', figures: everyone });
  expect((await screen.findAllByText(/Asistencia sin registrar/u)).length).toBe(2);
  expect(screen.queryByRole('button', { name: /asistencia/u })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Recordar/u })).not.toBeInTheDocument();
});

it('cancela con motivo', async () => {
  const sent = open(DRAFT_DETAIL, {
    [`POST ${BASE}/${DRAFT.id}/actions/cancel`]: noContent,
  });
  const dialog = within(await openDialog('Cancelar capacitación'));
  await userEvent.type(dialog.getByLabelText(/^Motivo/u), 'Se repite');
  await userEvent.click(dialog.getByRole('button', { name: 'Cancelar capacitación' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/cancel')?.body).toEqual({ reason: 'Se repite' });
  });
});

it.each([
  ['closed', null, /las cifras ya no cambian/u],
  ['cancelled', 'Se repite', /Se canceló/u],
] as const)('%s: se consulta y no se cambia', async (stage, reason, note) => {
  open({ ...PUBLISHED_DETAIL, stage, cancel_reason: reason });
  expect(await screen.findByText(note)).toBeInTheDocument();
  for (const name of [/^Editar/u, /^Agregar material/u, /^Cerrar cap/u, /^Cancelar cap/u]) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  }
});

it('el detalle ajeno no ofrece cambios', async () => {
  open({ ...PUBLISHED_DETAIL, is_owner: false });
  expect(await screen.findByRole('button', { name: /^Cerrar capacitación/u })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^(Recordar|Editar|Cancelar)/u })).toBeNull();
});
