import {
  courseEnrollmentListResponseSchema,
  openCourseListResponseSchema,
  trainingPartnerListResponseSchema,
  type OpenCourse,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';
import {
  act,
  afterDays,
  agreementOf,
  courseBody,
  courseFor,
  day,
  enroll,
  idOf,
  keyedPost,
  managedCourse,
  ME,
  ownEnrollment,
  partnerFor,
  partyFor,
  withCertificate,
} from './support/wellbeing-fixture.js';

// Cursos de entidades aliadas (B53, paso 3): cupos, inscripción, certificado, convenio vencido,
// permiso negado y aislamiento entre empresas.

const scenario = new AccessScenario('cursos');
const COURSES = '/v1/hr/course-offers';
const ENROLLMENTS = '/v1/hr/course-enrollments';
const PARTNERS = '/v1/hr/training-partners';

async function openCourse(person: Person, id: string): Promise<OpenCourse | undefined> {
  const response = await scenario.get(`${ME}/courses`, person.session);
  return openCourseListResponseSchema.parse(response.body).data.find((course) => course.id === id);
}

function decide(staff: Staff, id: string, action: string, version: number, body: object = {}) {
  return act(scenario, staff.hr, `${ENROLLMENTS}/${id}/actions/${action}`, version, body);
}

it('el último cupo es de una sola persona; rechazar o cancelar lo devuelve', async () => {
  const staff = await staffFixture(scenario, 'curso-cupo');
  const course = await courseFor(scenario, staff, { seats: 1 });
  const people = [staff.worker, staff.peer, staff.boss];
  const results = await Promise.all(people.map(async (person) => enroll(scenario, person, course)));
  expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
  expect((await managedCourse(scenario, staff, course)).taken_seats).toBe(1);

  const list = await scenario.get(ENROLLMENTS, staff.hr.session);
  const [taken] = courseEnrollmentListResponseSchema
    .parse(list.body)
    .data.filter((row) => row.course.id === course);
  const id = taken?.id ?? '';
  await decide(staff, id, 'reject', 1, {}).expect(422);
  await decide(staff, id, 'reject', 1, { reason: 'El grupo ya empezó' }).expect(204);
  await decide(staff, id, 'confirm', 2).expect(409);
  expect((await managedCourse(scenario, staff, course)).taken_seats).toBe(0);

  const next = await idOf(enroll(scenario, staff.peer, course));
  await decide(staff, next, 'confirm', 1).expect(204);
  await act(scenario, staff.peer, `${ME}/enrollments/${next}/actions/cancel`, 2).expect(204);
  await act(scenario, staff.peer, `${ME}/enrollments/${next}/actions/cancel`, 3).expect(409);
  expect((await managedCourse(scenario, staff, course)).taken_seats).toBe(0);
});

it('un reintento no inscribe dos veces, y un curso cerrado o pasado no recibe a nadie', async () => {
  let staff = await staffFixture(scenario, 'curso-reintento');
  const course = await courseFor(scenario, staff, { enroll_until: day(scenario, 1) });
  const key = uuidv7();
  const id = await idOf(enroll(scenario, staff.worker, course, key));
  expect(await idOf(enroll(scenario, staff.worker, course, key))).toBe(id);
  await enroll(scenario, staff.peer, course, key).expect(409);
  await enroll(scenario, staff.worker, course).expect(409);
  expect((await openCourse(staff.worker, course))?.enrollment_status).toBe('requested');

  const closed = await courseFor(scenario, staff);
  await act(scenario, staff.hr, `${COURSES}/${closed}/actions/close`, 1).expect(204);
  await enroll(scenario, staff.worker, closed).expect(404);
  staff = await afterDays(scenario, staff, 2);
  expect(await openCourse(staff.peer, course)).toBeUndefined();
  await enroll(scenario, staff.peer, course).expect(404);
});

it('el certificado se revisa: devuelto con motivo, adjuntado otra vez y aprobado', async () => {
  const staff = await staffFixture(scenario, 'curso-certificado');
  const id = await withCertificate(scenario, staff);
  await decide(staff, id, 'return', 3, { reason: 'No se lee el nombre' }).expect(204);
  expect(await ownEnrollment(scenario, staff.worker, id)).toMatchObject({
    status: 'enrolled',
    reason: 'No se lee el nombre',
    has_certificate: false,
  });
  const news = await scenario.inTenant((tx) =>
    tx.outboxEvent.findMany({ where: { eventType: 'hr.course.decided' } }),
  );
  const own = news.filter(({ payload }) => JSON.stringify(payload).includes(id));
  expect(own.map(({ payload }) => payload)).toContainEqual({
    enrollment_id: id,
    decision: 'return',
    recipients: [staff.worker.id],
  });
  await decide(staff, id, 'approve', 4).expect(409);
  const attach = `${ME}/enrollments/${id}/actions/certificate`;
  const foreign = { file_id: await availableFile(scenario, staff.peer) };
  await act(scenario, staff.worker, attach, 4, foreign).expect(422);
  const file = { file_id: await availableFile(scenario, staff.worker) };
  await act(scenario, staff.peer, attach, 4, file).expect(404);
  await act(scenario, staff.worker, attach, 4, file).expect(204);
  await decide(staff, id, 'approve', 5).expect(204);
  expect((await ownEnrollment(scenario, staff.worker, id)).status).toBe('completed');

  const link = `${ME}/enrollments/${id}/certificate/download-link`;
  await scenario.post(link, staff.worker.session).expect(200);
  // El jefe y un compañero no abren el certificado de otra persona.
  for (const person of [staff.peer, staff.boss]) {
    await scenario.post(link, person.session).expect(404);
    const managed = `${ENROLLMENTS}/${id}/certificate/download-link`;
    await scenario.post(managed, person.session).expect(403);
  }
});

it('si la inscripción es en la entidad queda inscrita sin tomar cupo aquí', async () => {
  const staff = await staffFixture(scenario, 'curso-entidad');
  const site = { enrollment_mode: 'partner', link_url: 'https://entidad.example', seats: 1 };
  const course = await courseFor(scenario, staff, { ...site, gives_certificate: false });
  const id = await idOf(enroll(scenario, staff.worker, course));
  await idOf(enroll(scenario, staff.peer, course));
  expect((await managedCourse(scenario, staff, course)).taken_seats).toBe(0);
  const attach = `${ME}/enrollments/${id}/actions/certificate`;
  const file = { file_id: await availableFile(scenario, staff.worker) };
  await act(scenario, staff.worker, attach, 1, file).expect(409);
  await decide(staff, id, 'approve', 1).expect(204);
  expect((await ownEnrollment(scenario, staff.worker, id)).status).toBe('completed');
});

it('«en convenio» exige convenio vigente y deja de decirse cuando vence', async () => {
  let staff = await staffFixture(scenario, 'curso-convenio');
  const talking = courseBody(await partnerFor(scenario, staff), { under_agreement: true });
  await keyedPost(scenario, staff.hr, COURSES, talking).expect(422);

  const expired = await agreementOf(scenario, staff.hr, day(scenario, -1));
  const partyId = await partyFor(scenario);
  const create = (body: object) =>
    keyedPost(scenario, staff.hr, PARTNERS, { party_id: partyId, ...body });
  await create(expired).expect(422);
  const agreement = await agreementOf(scenario, staff.hr, day(scenario, 1));
  const partner = await idOf(create(agreement));
  await create(agreement).expect(409);
  const body = courseBody(partner, { under_agreement: true });
  const course = await idOf(keyedPost(scenario, staff.hr, COURSES, body));
  expect((await openCourse(staff.worker, course))?.under_agreement).toBe(true);

  staff = await afterDays(scenario, staff, 2);
  expect((await openCourse(staff.worker, course))?.under_agreement).toBe(false);
  const partners = await scenario.get(PARTNERS, staff.hr.session);
  const listed = trainingPartnerListResponseSchema.parse(partners.body).data;
  expect(listed.find(({ id }) => id === partner)?.status).toBe('expired');
  const renewed = { ...agreement, agreement_ends_on: day(scenario, 30) };
  await scenario.patch(`${PARTNERS}/${partner}`, staff.hr.session, renewed, 1).expect(204);
  expect((await openCourse(staff.worker, course))?.under_agreement).toBe(true);
});

it('solo Talento humano gestiona, y otra empresa no ve ni toca nada', async () => {
  const staff = await staffFixture(scenario, 'curso-permiso');
  const partner = await partnerFor(scenario, staff);
  const id = await withCertificate(scenario, staff);
  const course = (await ownEnrollment(scenario, staff.worker, id)).course.id;
  for (const path of [COURSES, ENROLLMENTS, PARTNERS]) {
    await scenario.get(path, staff.boss.session).expect(403);
  }
  await keyedPost(scenario, staff.boss, COURSES, courseBody(partner)).expect(403);
  const approve = `${ENROLLMENTS}/${id}/actions/approve`;
  await act(scenario, staff.worker, approve, 3).expect(403);

  const tenantId = scenario.otherTenant.id;
  const roles = ['TALENTO_HUMANO', 'COLABORADOR'] as const;
  const other = await scenario.person('curso-otra', [...roles], { tenantId });
  expect(await openCourse(other, course)).toBeUndefined();
  expect((await scenario.get(ENROLLMENTS, other.session)).text).not.toContain(id);
  await act(scenario, other, approve, 3).expect(404);
  await act(scenario, other, `${COURSES}/${course}/actions/close`, 1).expect(404);
  await scenario
    .patch(`${PARTNERS}/${partner}`, other.session, { status: 'talking' }, 1)
    .expect(404);
  await keyedPost(scenario, other, COURSES, courseBody(partner)).expect(422);
});
