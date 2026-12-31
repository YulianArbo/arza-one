import {
  courseOfferListResponseSchema,
  hrCreatedResponseSchema,
  managedBoardPostListResponseSchema,
  ownEnrollmentListResponseSchema,
  type CourseOffer,
  type ManagedBoardPost,
  type OwnEnrollment,
} from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { addDays, bogotaToday } from '../../../../src/modules/core/index.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { organizationBody } from '../../party/support/party-scenario.js';
import { availableFile, staffFixture, type Staff } from './people-fixture.js';

// Cartelera, cursos y entidades de prueba (B53, paso 3). Datos ficticios.

export const ME = '/v1/hr/me/wellbeing';

export const day = (s: AccessScenario, days = 0): string =>
  addDays(bogotaToday(s.clock.now()), days);

export function keyedPost(
  s: AccessScenario,
  person: Person,
  path: string,
  body: object = {},
  key = uuidv7(),
): request.Test {
  return s.post(path, person.session, body).set('Idempotency-Key', key);
}

/** POST con If-Match. */
export function act(
  s: AccessScenario,
  person: Person,
  path: string,
  version: number,
  body: object = {},
): request.Test {
  return s.post(path, person.session, body).set('If-Match', `"${String(version)}"`);
}

export async function idOf(test: request.Test): Promise<string> {
  const response = await test;
  if (response.status !== 201) throw new Error(response.text);
  return hrCreatedResponseSchema.parse(response.body).id;
}

export function postBody(s: AccessScenario, extra: object = {}): object {
  return {
    kind: 'notice',
    title: 'Aviso de prueba',
    body: 'Contenido de prueba para la cartelera.',
    starts_on: day(s),
    ends_on: day(s, 5),
    ...extra,
  };
}

export function activityBody(s: AccessScenario, seats: number | null, extra: object = {}): object {
  const activity = { scheduled_on: day(s, 3), hours: 2, place: 'Parque de prueba', seats };
  return postBody(s, { kind: 'activity', title: 'Caminata de prueba', activity, ...extra });
}

export async function managedPost(
  s: AccessScenario,
  staff: Staff,
  id: string,
): Promise<ManagedBoardPost> {
  const response = await s.get('/v1/hr/board-posts', staff.hr.session);
  const found = managedBoardPostListResponseSchema
    .parse(response.body)
    .data.find((post) => post.id === id);
  if (found === undefined) throw new Error('La publicación no está en la lista.');
  return found;
}

/** Publica una actividad con inscripción; devuelve la publicación y su formación. */
export async function publishedActivity(
  s: AccessScenario,
  staff: Staff,
  seats: number | null,
): Promise<{ readonly postId: string; readonly activityId: string }> {
  const postId = await idOf(keyedPost(s, staff.hr, '/v1/hr/board-posts', activityBody(s, seats)));
  const post = await managedPost(s, staff, postId);
  if (post.activity === null) throw new Error('La publicación no tiene actividad.');
  return { postId, activityId: post.activity.id };
}

const walkStaff = new WeakMap<AccessScenario, Promise<Staff>>();

/** Las mismas personas para todo el recorrido de rutas, por el mismo límite. */
export async function sharedStaff(s: AccessScenario): Promise<Staff> {
  const staff = walkStaff.get(s) ?? staffFixture(s, 'recorrido-bienestar');
  walkStaff.set(s, staff);
  return staff;
}

/** Una imagen ya revisada que subió la persona. */
export async function availableImage(s: AccessScenario, owner: Person): Promise<string> {
  return availableFile(s, owner, 'image/png');
}

/** Pasan los días y las personas vuelven a iniciar sesión, que ya había vencido. */
export async function afterDays(s: AccessScenario, staff: Staff, days: number): Promise<Staff> {
  s.clock.advance(days * 24 * 60 * 60 * 1000);
  return {
    ...staff,
    hr: await s.refresh(staff.hr),
    worker: await s.refresh(staff.worker),
    peer: await s.refresh(staff.peer),
  };
}

// El plan de la empresa de prueba limita sus usuarios: una sola persona registra todos los terceros.
const registrars = new WeakMap<AccessScenario, Promise<Person>>();

export async function partyFor(s: AccessScenario): Promise<string> {
  const sales = registrars.get(s) ?? s.person('registra-entidades', ['COMERCIAL']);
  registrars.set(s, sales);
  const { session } = await s.refresh(await sales);
  return idOf(s.post('/v1/parties', session, organizationBody()));
}

export async function agreementOf(
  s: AccessScenario,
  owner: Person,
  endsOn: string,
): Promise<object> {
  return {
    status: 'in_force',
    agreement_file_id: await availableFile(s, owner),
    agreement_ends_on: endsOn,
  };
}

/** Entidad en conversación, o con convenio si se le pasa. */
export async function partnerFor(
  s: AccessScenario,
  staff: Staff,
  agreement: object = { status: 'talking' },
): Promise<string> {
  const body = { party_id: await partyFor(s), ...agreement };
  return idOf(keyedPost(s, staff.hr, '/v1/hr/training-partners', body));
}

export function courseBody(partnerId: string, extra: object = {}): object {
  return {
    partner_id: partnerId,
    title: 'Curso de prueba',
    description: 'Contenido de prueba del curso.',
    modality: 'virtual',
    hours: 20,
    schedule: 'A su ritmo',
    cost: '0',
    gives_certificate: true,
    enrollment_mode: 'platform',
    ...extra,
  };
}

export async function courseFor(
  s: AccessScenario,
  staff: Staff,
  extra: object = {},
): Promise<string> {
  const body = courseBody(await partnerFor(s, staff), extra);
  return idOf(keyedPost(s, staff.hr, '/v1/hr/course-offers', body));
}

export async function managedCourse(
  s: AccessScenario,
  staff: Staff,
  id: string,
): Promise<CourseOffer> {
  const response = await s.get('/v1/hr/course-offers', staff.hr.session);
  const found = courseOfferListResponseSchema
    .parse(response.body)
    .data.find((course) => course.id === id);
  if (found === undefined) throw new Error('El curso no está en la lista.');
  return found;
}

export function enroll(
  s: AccessScenario,
  person: Person,
  courseId: string,
  key = uuidv7(),
): request.Test {
  return keyedPost(s, person, `${ME}/courses/${courseId}/actions/enroll`, {}, key);
}

export async function ownEnrollment(
  s: AccessScenario,
  person: Person,
  id: string,
): Promise<OwnEnrollment> {
  const response = await s.get(`${ME}/enrollments`, person.session);
  const found = ownEnrollmentListResponseSchema
    .parse(response.body)
    .data.find((enrollment) => enrollment.id === id);
  if (found === undefined) throw new Error('La inscripción no está en la lista.');
  return found;
}

/** Inscripción con el certificado por revisar (versión 3). */
export async function withCertificate(s: AccessScenario, staff: Staff): Promise<string> {
  const id = await idOf(enroll(s, staff.worker, await courseFor(s, staff)));
  await act(s, staff.hr, `/v1/hr/course-enrollments/${id}/actions/confirm`, 1).expect(204);
  const file = { file_id: await availableFile(s, staff.worker) };
  await act(s, staff.worker, `${ME}/enrollments/${id}/actions/certificate`, 2, file).expect(204);
  return id;
}
