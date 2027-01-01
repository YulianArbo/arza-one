import type { BoardPost, OwnActivity } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { apiError, json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRecordTab, openRow } from '../../test-support/hr-fixtures';
import { MY_SPACE } from '../hr/hr-b36-fixtures';
import { ProfileForYou } from '../profile/profile-for-you';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import { MyWellbeing } from './my-wellbeing';
import { COURSE, ENROLLED, OTHER_POSTS, OUTSIDE_COURSE, POST, WALK } from './wellbeing-fixtures';

// Mi perfil › Bienestar y formación (B53): cartelera, cursos y «Lo mío».

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/perfil/bienestar-y-formacion',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const BASE = '/v1/hr/me/wellbeing';

function serve(routes: object = {}): SentRequest[] {
  return serveSst(
    {
      [`GET ${BASE}/board`]: () => json({ data: [POST, ...OTHER_POSTS] }),
      [`GET ${BASE}/courses`]: () => json({ data: [COURSE, OUTSIDE_COURSE] }),
      [`GET ${BASE}/enrollments`]: () => json({ data: [ENROLLED] }),
      [`GET ${BASE}/activities`]: () => json({ data: [{ ...WALK, joined: true }] }),
      ...routes,
    },
    ['hr.employee.read', 'sst.incident.report'],
  );
}

const withActivity = (change: Partial<OwnActivity>): BoardPost => ({
  ...POST,
  activity: { ...WALK, ...change },
});

it('la cartelera se filtra por clase y dice el color también con texto', async () => {
  serve();
  show(<MyWellbeing />);
  const posts = await screen.findByRole('list', { name: 'Publicaciones' });
  expect(within(posts).getAllByRole('listitem')).toHaveLength(4);
  expect(within(posts).getByText('Quedan 3 de 10')).toBeInTheDocument();
  expect(within(posts).getByText('1,5 horas')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Qué quiere ver'), 'Beneficio');
  expect(within(posts).getAllByRole('listitem')).toHaveLength(1);
  const link = within(posts).getByRole('link', { name: /Ver más: Descuento de prueba/u });
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

it('«Asistiré» cambia a «Cancelar asistencia» y al revés', async () => {
  let joined = false;
  const change = (next: boolean) => () => {
    joined = next;
    return noContent();
  };
  const sent = serve({
    [`GET ${BASE}/board`]: () => json({ data: [withActivity({ joined })] }),
    [`POST ${BASE}/activities/${WALK.id}/actions/join`]: change(true),
    [`POST ${BASE}/activities/${WALK.id}/actions/leave`]: change(false),
  });
  show(<MyWellbeing />);
  await userEvent.click(await screen.findByRole('button', { name: `Asistiré a ${WALK.title}` }));
  const leave = await screen.findByRole('button', { name: `Cancelar asistencia a ${WALK.title}` });
  expect(screen.getByText('Va a asistir')).toBeInTheDocument();
  await userEvent.click(leave);
  expect(await screen.findByRole('button', { name: `Asistiré a ${WALK.title}` })).toBeEnabled();
  expect(sentTo(sent, '/actions/join')).toBeDefined();
  expect(sentTo(sent, '/actions/leave')).toBeDefined();
});

it.each([
  ['sin cupos', { seats_left: 0 }, 'Sin cupos'],
  ['cancelada', { status: 'cancelled', can_change: false }, 'Se canceló'],
  ['ya hecha', { status: 'held', can_change: false, attended: true, joined: true }, 'Asistió'],
] as const)('una actividad %s lo dice y no deja inscribirse', async (_case, change, text) => {
  serve({ [`GET ${BASE}/board`]: () => json({ data: [withActivity(change)] }) });
  show(<MyWellbeing />);
  expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /Asistiré|Cancelar/u })).not.toBeInTheDocument();
});

it('si alguien tomó el último cupo, lo explica sin perder la pantalla', async () => {
  const message = 'Ya no quedan cupos en esta actividad.';
  serve({
    [`POST ${BASE}/activities/${WALK.id}/actions/join`]: () => apiError(409, 'CONFLICT', message),
  });
  show(<MyWellbeing />);
  await userEvent.click(await screen.findByRole('button', { name: `Asistiré a ${WALK.title}` }));
  expect(await screen.findByText(message)).toBeInTheDocument();
});

it('se inscribe en un curso y avisa que es dentro de la jornada', async () => {
  const sent = serve({
    [`POST ${BASE}/courses/${COURSE.id}/actions/enroll`]: () => json({ id: ENROLLED.id }, 201),
  });
  show(<MyWellbeing initialTab="cursos" />);
  await openRow(COURSE.title);
  expect(screen.getByText(/acuérdelo antes con su jefe inmediato/u)).toBeInTheDocument();
  expect(screen.getByText('Del 18/01/2027 al 12/02/2027')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: `Inscribirme: ${COURSE.title}` }));
  expect(sentTo(sent, '/actions/enroll')?.headers['Idempotency-Key']).toBeTruthy();
});

it('si la inscripción es en la entidad, va a su sitio y vuelve a marcar', async () => {
  const sent = serve({
    [`POST ${BASE}/courses/${OUTSIDE_COURSE.id}/actions/enroll`]: () =>
      json({ id: ENROLLED.id }, 201),
  });
  show(<MyWellbeing initialTab="cursos" />);
  await openRow(OUTSIDE_COURSE.title);
  const link = screen.getByRole('link', { name: /Ir al sitio de la entidad/u });
  expect(link).toHaveAttribute('href', OUTSIDE_COURSE.link_url);
  expect(link).toHaveAttribute('target', '_blank');
  expect(screen.getByText('Gratis')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Inscribirme/u })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Ya me inscribí/u }));
  expect(sentTo(sent, '/actions/enroll')).toBeDefined();
});

it('un curso ya pedido o sin cupos no se puede volver a pedir', async () => {
  const full = { ...COURSE, id: OUTSIDE_COURSE.id, title: 'Curso lleno', seats_left: 0 };
  serve({
    [`GET ${BASE}/courses`]: () =>
      json({ data: [{ ...COURSE, enrollment_status: 'requested' }, full] }),
  });
  show(<MyWellbeing initialTab="cursos" />);
  await openRow(COURSE.title);
  expect(screen.getByText('Su inscripción está en la pestaña «Lo mío».')).toBeInTheDocument();
  await openRow('Curso lleno');
  expect(screen.queryByRole('button', { name: /^Inscribirme/u })).not.toBeInTheDocument();
});

it('en «Lo mío» ve el motivo, pide el certificado y cancela con la versión que vio', async () => {
  const path = `${BASE}/enrollments/${ENROLLED.id}/actions`;
  const sent = serve({ [`POST ${path}/cancel`]: noContent });
  show(<MyWellbeing initialTab="mio" />);
  await openRow(ENROLLED.course.name);
  expect(screen.getByText('No se lee el nombre.')).toBeInTheDocument();
  const dialog = await openDialog(`Adjuntar certificado de ${ENROLLED.course.name}`);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar a Talento Humano' }));
  expect(await within(dialog).findByText(/Adjunte su certificado/u)).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(screen.getByRole('button', { name: /^Cancelar inscripción a/u }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sí, cancelar' }));
  expect(sentTo(sent, '/actions/cancel')?.headers['If-Match']).toContain('4');
});

it('en «Lo mío» están sus actividades', async () => {
  serve({ [`GET ${BASE}/enrollments`]: () => json({ data: [] }) });
  show(<MyWellbeing />);
  await openRecordTab('Lo mío');
  expect(await screen.findByText('Aún no se ha inscrito en un curso.')).toBeInTheDocument();
  await openRow(WALK.title);
  expect(screen.getByRole('button', { name: /^Cancelar asistencia/u })).toBeInTheDocument();
});

it('sin publicaciones, cursos ni actividades, cada lista lo dice', async () => {
  const empty = () => json({ data: [] });
  serve({
    [`GET ${BASE}/board`]: empty,
    [`GET ${BASE}/courses`]: empty,
    [`GET ${BASE}/activities`]: empty,
  });
  show(<MyWellbeing />);
  expect(await screen.findByText('Hoy no hay publicaciones en la cartelera.')).toBeInTheDocument();
  await openRecordTab('Cursos');
  expect(await screen.findByText(/no hay cursos/iu)).toBeInTheDocument();
  await openRecordTab('Lo mío');
  expect(await screen.findByText(/^Aún no .*actividad/u)).toBeInTheDocument();
});

it('si no hay de la clase escogida, lo dice', async () => {
  serve({ [`GET ${BASE}/board`]: () => json({ data: [withActivity({ attended: false })] }) });
  show(<MyWellbeing />);
  expect(await screen.findByText('No asistió')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Qué quiere ver'), 'Aviso');
  expect(screen.getByText('Hoy no hay publicaciones de esa clase.')).toBeInTheDocument();
});

it('la imagen se pide una sola vez y es decorativa', async () => {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:imagen', revokeObjectURL: vi.fn() }),
  );
  const [, notice] = OTHER_POSTS;
  const file = 'http://api.test/v1/files/downloads/imagen';
  const sent = serve({
    [`GET ${BASE}/board`]: () => json({ data: [{ ...notice, has_image: true }] }),
    [`POST ${BASE}/board/${notice?.id ?? ''}/image/download-link`]: () =>
      json({ url: file, expires_at: '2026-12-31T20:00:00.000Z' }),
    'GET /v1/files/downloads/imagen': () => new Response('imagen'),
  });
  show(<MyWellbeing />);
  await vi.waitFor(() => {
    expect(document.querySelector('img[src="blob:imagen"]')).toHaveAttribute('alt', '');
  });
  await openRecordTab('Cursos');
  await openRecordTab('Cartelera');
  expect(sent.filter(({ path }) => path.endsWith('/download-link'))).toHaveLength(1);
});

it.each([
  [{ starts_on: null, ends_on: null, enroll_until: null }, 'Por definir'],
  [{ starts_on: '2027-01-18', ends_on: null }, 'Desde el 18/01/2027'],
  [{ starts_on: null, ends_on: '2027-02-12' }, 'Hasta el 12/02/2027'],
])('un curso con fechas incompletas las explica (%#)', async (change, text) => {
  const course = { ...COURSE, ...change, gives_certificate: false };
  serve({ [`GET ${BASE}/courses`]: () => json({ data: [course] }) });
  show(<MyWellbeing initialTab="cursos" />);
  await openRow(course.title);
  expect(screen.getByText(text)).toBeInTheDocument();
});

it('«Para usted» lleva a Bienestar y formación', async () => {
  serve({
    'GET /v1/hr/me': () => json(MY_SPACE),
    'GET /v1/sst/me/breaks': () => apiError(500, 'INTERNAL', 'No se pudo cargar.'),
  });
  show(<ProfileForYou />);
  const link = await screen.findByRole('link', { name: /Bienestar y formación/u });
  expect(link).toHaveAttribute('href', '/app/perfil/bienestar-y-formacion');
});
