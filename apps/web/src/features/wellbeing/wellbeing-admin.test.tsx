import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRecordTab, openRow } from '../../test-support/hr-fixtures';
import { ORGANIZATION } from '../../test-support/party-fixtures';
import { bogotaToday } from '../crm/labels';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import { WellbeingAdmin } from './wellbeing-admin';
import { MANAGED_POST, OFFER, PARTNER, REQUESTED, TO_REVIEW, WELL_ID } from './wellbeing-fixtures';

// Talento y SST › Bienestar y formación (B53): cartelera, cursos, inscripciones y entidades.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst/bienestar-y-formacion',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const HR: readonly PermissionCode[] = ['hr.wellbeing.manage', 'hr.training.manage', 'party.read'];
const POSTS = '/v1/hr/board-posts';
const ENROLLMENTS = '/v1/hr/course-enrollments';
const CREATED = () => json({ id: WELL_ID(90) }, 201);

function serve(routes: object = {}, codes = HR): SentRequest[] {
  return serveSst(
    {
      [`GET ${POSTS}`]: () => json({ data: [MANAGED_POST] }),
      'GET /v1/hr/course-offers': () => json({ data: [OFFER] }),
      [`GET ${ENROLLMENTS}`]: () => json({ data: [REQUESTED, TO_REVIEW] }),
      'GET /v1/hr/training-partners': () => json({ data: [PARTNER] }),
      'GET /v1/parties': () => json({ data: [ORGANIZATION], next_cursor: null }),
      ...routes,
    },
    codes,
  );
}

it('publica una actividad con inscripción y señala el campo que falta', async () => {
  const sent = serve({ [`POST ${POSTS}`]: CREATED });
  show(<WellbeingAdmin />);
  const dialog = within(await openDialog('Publicar'));
  await userEvent.selectOptions(dialog.getByLabelText(/^Clase/u), 'Actividad');
  expect(dialog.queryByLabelText(/^Lugar/u)).not.toBeInTheDocument();
  await userEvent.selectOptions(dialog.getByLabelText(/se inscribe/u), 'yes');
  await userEvent.type(dialog.getByLabelText(/^Título/u), 'Torneo de prueba');
  await userEvent.type(dialog.getByLabelText(/^Texto/u), 'Empieza a las 3 p. m.');
  await userEvent.type(dialog.getByLabelText(/^Fecha de la actividad/u), '2099-02-01');
  await userEvent.type(dialog.getByLabelText(/^Se retira/u), '2099-02-01');
  await userEvent.type(dialog.getByLabelText(/^Cupos/u), '8');
  await userEvent.click(dialog.getByRole('button', { name: 'Publicar' }));
  expect(dialog.getByLabelText(/^Lugar/u)).toHaveAttribute('aria-invalid', 'true');
  expect(sentTo(sent, POSTS)).toBeUndefined();
  await userEvent.type(dialog.getByLabelText(/^Lugar/u), 'Cancha de prueba');
  await userEvent.click(dialog.getByRole('button', { name: 'Publicar' }));
  expect(sentTo(sent, POSTS)?.body).toEqual({
    kind: 'activity',
    title: 'Torneo de prueba',
    body: 'Empieza a las 3 p. m.',
    starts_on: bogotaToday(),
    ends_on: '2099-02-01',
    link_url: null,
    image_file_id: null,
    activity: { scheduled_on: '2099-02-01', hours: 1, place: 'Cancha de prueba', seats: 8 },
  });
});

it('edita sin perder la imagen ni la actividad, y puede quitar la imagen', async () => {
  const post = { ...MANAGED_POST, image_file_id: WELL_ID(80) };
  const sent = serve({
    [`GET ${POSTS}`]: () => json({ data: [post] }),
    [`PATCH ${POSTS}/${post.id}`]: noContent,
  });
  show(<WellbeingAdmin />);
  await openRow(post.title);
  const save = async (drop: boolean): Promise<void> => {
    const dialog = within(await openDialog(`Editar ${post.title}`));
    if (drop) await userEvent.click(dialog.getByLabelText(/Quitar la imagen actual/u));
    await userEvent.click(dialog.getByRole('button', { name: 'Guardar' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  };
  await save(false);
  await save(true);
  const bodies = sent.filter(({ method }) => method === 'PATCH');
  expect(bodies.map(({ body }) => (body as typeof post).image_file_id)).toEqual([
    WELL_ID(80),
    null,
  ]);
  expect(bodies[0]?.body).toMatchObject({ kind: 'activity', activity: { seats: 10, hours: 1.5 } });
  expect(bodies[0]?.headers['If-Match']).toContain('2');
});

it('pone de primera y termina con confirmación', async () => {
  const sent = serve({
    [`POST ${POSTS}/${MANAGED_POST.id}/actions/pin`]: noContent,
    [`POST ${POSTS}/${MANAGED_POST.id}/actions/end`]: noContent,
  });
  show(<WellbeingAdmin />);
  await openRow(MANAGED_POST.title);
  await userEvent.click(screen.getByRole('button', { name: /^Poner de primera/u }));
  expect(sentTo(sent, '/actions/pin')?.body).toEqual({ pinned: true });
  await userEvent.click(screen.getByRole('button', { name: `Terminar ${MANAGED_POST.title}` }));
  expect(await screen.findByText(/La actividad sigue en pie/u)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Sí, terminar' }));
  expect(sentTo(sent, '/actions/end')).toBeDefined();
});

it('registra la asistencia en la formación de siempre, con la versión de la actividad', async () => {
  const activity = MANAGED_POST.activity && {
    ...MANAGED_POST.activity,
    scheduled_on: '2026-01-15',
  };
  const path = `/v1/hr/trainings/${activity?.id ?? ''}/actions/attendance`;
  const sent = serve({
    [`GET ${POSTS}`]: () => json({ data: [{ ...MANAGED_POST, activity }] }),
    [`POST ${path}`]: noContent,
  });
  show(<WellbeingAdmin />);
  await openRow(MANAGED_POST.title);
  expect(screen.getByText(/Ana Prueba/u)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancelar actividad' })).toBeInTheDocument();
  const dialog = within(await openDialog('Registrar asistencia'));
  await userEvent.selectOptions(dialog.getByLabelText(/¿asistió\?/u), 'si');
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar asistencia' }));
  expect(sentTo(sent, '/actions/attendance')?.headers['If-Match']).toContain('4');
});

it('una publicación terminada ya no se cambia', async () => {
  serve({ [`GET ${POSTS}`]: () => json({ data: [{ ...MANAGED_POST, status: 'ended' }] }) });
  show(<WellbeingAdmin />);
  await openRow(MANAGED_POST.title);
  expect(screen.queryByRole('button', { name: /^(Editar|Terminar)/u })).not.toBeInTheDocument();
});

it('publica un curso «en convenio» y lo cierra', async () => {
  const sent = serve({
    'POST /v1/hr/course-offers': CREATED,
    [`POST /v1/hr/course-offers/${OFFER.id}/actions/close`]: noContent,
  });
  show(<WellbeingAdmin />);
  await openRecordTab('Cursos');
  const dialog = within(await openDialog('Publicar curso'));
  expect(dialog.queryByLabelText(/en convenio/u)).not.toBeInTheDocument();
  await userEvent.selectOptions(dialog.getByLabelText(/^Entidad/u), PARTNER.party.name);
  await userEvent.selectOptions(dialog.getByLabelText(/en convenio/u), 'yes');
  await userEvent.type(dialog.getByLabelText(/^Nombre del curso/u), 'Curso nuevo');
  await userEvent.type(dialog.getByLabelText(/^De qué trata/u), 'Contenido de prueba');
  await userEvent.selectOptions(dialog.getByLabelText(/^Modalidad/u), 'Virtual');
  await userEvent.type(dialog.getByLabelText(/^Duración/u), '12');
  await userEvent.type(dialog.getByLabelText(/^Horario/u), 'A su ritmo');
  await userEvent.click(dialog.getByRole('button', { name: 'Publicar curso' }));
  expect(sentTo(sent, '/course-offers')?.body).toMatchObject({
    partner_id: PARTNER.id,
    hours: 12,
    cost: '0',
    under_agreement: true,
    within_working_hours: false,
    gives_certificate: true,
    seats: null,
    enroll_until: null,
  });
  await openRow(OFFER.title);
  expect(screen.getByText('3 de 5 tomados')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: `Cerrar curso ${OFFER.title}` }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sí, cerrar' }));
  expect(sentTo(sent, '/actions/close')).toBeDefined();
});

it('decide las inscripciones: recuerda al jefe, confirma y devuelve con motivo', async () => {
  const sent = serve({
    [`POST ${ENROLLMENTS}/${REQUESTED.id}/actions/confirm`]: noContent,
    [`POST ${ENROLLMENTS}/${TO_REVIEW.id}/actions/return`]: noContent,
  });
  show(<WellbeingAdmin />);
  expect(await screen.findByRole('tab', { name: /Inscripciones.*faltan 2/u })).toBeVisible();
  await openRecordTab('Inscripciones');
  await openRow('Ana Prueba');
  expect(screen.getByText(/confirme antes con el jefe inmediato/u)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Confirmar inscripción/u }));
  expect(sentTo(sent, '/actions/confirm')?.headers['If-Match']).toContain('1');
  await openRow('Luis Prueba');
  expect(screen.getByRole('button', { name: /^Aprobar certificado/u })).toBeInTheDocument();
  const dialog = within(await openDialog('Devolver certificado de Luis Prueba'));
  await userEvent.type(dialog.getByLabelText(/^Motivo/u), 'Falta la firma.');
  await userEvent.click(dialog.getByRole('button', { name: 'Devolver certificado' }));
  expect(sentTo(sent, '/actions/return')?.body).toEqual({ reason: 'Falta la firma.' });
});

it('rechaza, aprueba y marca terminado un curso que no da certificado', async () => {
  const done = { ...REQUESTED, status: 'enrolled', gives_certificate: false, reason: 'Ya pagó.' };
  const sent = serve({
    [`GET ${ENROLLMENTS}`]: () =>
      json({
        data: [
          { ...done, id: WELL_ID(52), employee: { id: WELL_ID(3), name: 'Eva Prueba' } },
          TO_REVIEW,
          REQUESTED,
        ],
      }),
    [`POST ${ENROLLMENTS}/${REQUESTED.id}/actions/reject`]: noContent,
    [`POST ${ENROLLMENTS}/${TO_REVIEW.id}/actions/approve`]: noContent,
    [`POST ${ENROLLMENTS}/${WELL_ID(52)}/actions/approve`]: noContent,
  });
  show(<WellbeingAdmin />);
  await openRecordTab('Inscripciones');
  await openRow('Eva Prueba');
  expect(screen.getByText('Ya pagó.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Marcar curso terminado/u }));
  await openRow('Luis Prueba');
  await userEvent.click(screen.getByRole('button', { name: /^Aprobar certificado/u }));
  await openRow('Ana Prueba');
  const dialog = within(await openDialog('Rechazar inscripción de Ana Prueba'));
  await userEvent.type(dialog.getByLabelText(/^Motivo/u), 'No hay cupo.');
  await userEvent.click(dialog.getByRole('button', { name: 'Rechazar inscripción' }));
  expect(sentTo(sent, '/actions/reject')?.body).toEqual({ reason: 'No hay cupo.' });
  expect(sent.filter(({ path }) => path.endsWith('/actions/approve'))).toHaveLength(2);
});

it('una entidad en conversación y una actividad ya hecha muestran su estado', async () => {
  const talking = {
    ...PARTNER,
    status: 'talking',
    agreement_file_id: null,
    agreement_ends_on: null,
  };
  const held = MANAGED_POST.activity && {
    ...MANAGED_POST.activity,
    status: 'held',
    seats: null,
    attendees: MANAGED_POST.activity.attendees.map((one) => ({ ...one, attended: false })),
  };
  serve({
    [`GET ${POSTS}`]: () => json({ data: [{ ...MANAGED_POST, pinned: true, activity: held }] }),
    'GET /v1/hr/training-partners': () => json({ data: [talking] }),
  });
  show(<WellbeingAdmin />);
  await openRow(MANAGED_POST.title);
  expect(screen.getByText(/nadie/u)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Quitar de primera/u })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cancelar actividad' })).not.toBeInTheDocument();
  await openRecordTab('Entidades');
  await openRow(PARTNER.party.name);
  expect(screen.getByText('Sin convenio')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Abrir convenio/u })).not.toBeInTheDocument();
});

it('sin nada registrado, cada pestaña lo dice', async () => {
  const empty = () => json({ data: [] });
  serve({
    [`GET ${POSTS}`]: empty,
    'GET /v1/hr/course-offers': empty,
    [`GET ${ENROLLMENTS}`]: empty,
    'GET /v1/hr/training-partners': empty,
  });
  show(<WellbeingAdmin />);
  for (const tab of ['Cartelera', 'Cursos', 'Inscripciones', 'Entidades']) {
    await openRecordTab(tab);
    expect((await screen.findAllByText(/^(Aún no hay|No hay)/u)).length).toBeGreaterThan(0);
  }
});

it('agrega una entidad ya registrada y conserva el PDF al actualizar el convenio', async () => {
  const sent = serve({
    'POST /v1/hr/training-partners': CREATED,
    [`PATCH /v1/hr/training-partners/${PARTNER.id}`]: noContent,
  });
  show(<WellbeingAdmin />);
  await openRecordTab('Entidades');
  const dialog = within(await openDialog('Agregar entidad'));
  await userEvent.selectOptions(await dialog.findByLabelText('Entidad'), ORGANIZATION.name);
  await userEvent.selectOptions(dialog.getByLabelText('Estado'), 'in_force');
  await userEvent.click(dialog.getByRole('button', { name: 'Agregar entidad' }));
  expect(dialog.getAllByText(/lleva su PDF y su fecha final/u).length).toBeGreaterThan(0);
  await userEvent.selectOptions(dialog.getByLabelText('Estado'), 'talking');
  await userEvent.click(dialog.getByRole('button', { name: 'Agregar entidad' }));
  expect(sentTo(sent, '/training-partners')?.body).toMatchObject({
    party_id: ORGANIZATION.id,
    status: 'talking',
  });
  await openRow(PARTNER.party.name);
  const edit = within(await openDialog(`Actualizar convenio de ${PARTNER.party.name}`));
  await userEvent.click(edit.getByRole('button', { name: 'Guardar' }));
  const patch = sent.find(({ method }) => method === 'PATCH');
  expect(patch?.body).toMatchObject({
    status: 'in_force',
    agreement_file_id: PARTNER.agreement_file_id,
    agreement_ends_on: '2027-12-31',
  });
});

it('sin el permiso de formación solo ve la cartelera, y no pide lo demás', async () => {
  const sent = serve({}, ['hr.wellbeing.manage']);
  show(<WellbeingAdmin />);
  await openRow(MANAGED_POST.title);
  expect(screen.getAllByRole('tab')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Cancelar actividad' })).not.toBeInTheDocument();
  expect(sent.some(({ path }) => path === ENROLLMENTS)).toBe(false);
});
