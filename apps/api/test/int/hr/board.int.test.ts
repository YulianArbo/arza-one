import {
  boardPostListResponseSchema,
  ownActivityListResponseSchema,
  trainingListResponseSchema,
  type BoardPost,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { availableFile, staffFixture } from './support/people-fixture.js';
import {
  act,
  activityBody,
  afterDays,
  availableImage,
  day,
  idOf,
  keyedPost,
  managedPost,
  ME,
  postBody,
  publishedActivity,
} from './support/wellbeing-fixture.js';

// Cartelera de bienestar (B53, paso 3): sale y se retira por fecha, el último cupo es de una sola
// persona, la asistencia es la de la formación, permiso negado y aislamiento entre empresas.

const scenario = new AccessScenario('cartelera');
const POSTS = '/v1/hr/board-posts';

async function boardOf(person: Person): Promise<BoardPost[]> {
  const response = await scenario.get(`${ME}/board`, person.session);
  return boardPostListResponseSchema.parse(response.body).data;
}

const ids = (posts: readonly { readonly id: string }[]) => posts.map(({ id }) => id);

function join(person: Person, activityId: string) {
  return scenario.post(`${ME}/activities/${activityId}/actions/join`, person.session);
}

function leave(person: Person, activityId: string) {
  return scenario.post(`${ME}/activities/${activityId}/actions/leave`, person.session);
}

it('cada publicación sale y se retira sola, y terminarla la quita enseguida', async () => {
  let staff = await staffFixture(scenario, 'cartelera-fechas');
  const dates = { starts_on: day(scenario, 1), ends_on: day(scenario, 2) };
  const key = uuidv7();
  const later = await idOf(keyedPost(scenario, staff.hr, POSTS, postBody(scenario, dates), key));
  const again = keyedPost(scenario, staff.hr, POSTS, postBody(scenario, dates), key);
  expect(await idOf(again)).toBe(later);
  const now = await idOf(keyedPost(scenario, staff.hr, POSTS, postBody(scenario)));
  expect(ids(await boardOf(staff.worker))).toContain(now);
  expect(ids(await boardOf(staff.worker))).not.toContain(later);
  expect((await managedPost(scenario, staff, later)).status).toBe('scheduled');

  staff = await afterDays(scenario, staff, 1);
  const pinned = `${POSTS}/${later}/actions/pin`;
  await act(scenario, staff.hr, pinned, 1, { pinned: true }).expect(204);
  await act(scenario, staff.hr, pinned, 1, { pinned: false }).expect(409);
  expect(ids(await boardOf(staff.worker))[0]).toBe(later);
  await act(scenario, staff.hr, `${POSTS}/${now}/actions/end`, 1).expect(204);
  expect(ids(await boardOf(staff.worker))).not.toContain(now);
  await scenario.patch(`${POSTS}/${now}`, staff.hr.session, postBody(scenario), 2).expect(409);

  staff = await afterDays(scenario, staff, 2);
  expect(ids(await boardOf(staff.worker))).not.toContain(later);
  expect((await managedPost(scenario, staff, later)).status).toBe('expired');
});

it('dos personas no toman el último cupo a la vez', async () => {
  const staff = await staffFixture(scenario, 'cartelera-cupo');
  const { postId, activityId } = await publishedActivity(scenario, staff, 1);
  const people = [staff.worker, staff.peer, staff.boss];
  const results = await Promise.all(people.map(async (person) => join(person, activityId)));
  expect(results.map(({ status }) => status).sort()).toEqual([204, 409, 409]);
  const activity = (await managedPost(scenario, staff, postId)).activity;
  expect(activity).toMatchObject({ taken_seats: 1, seats: 1 });
  expect(activity?.attendees).toHaveLength(1);
});

it('cancelar devuelve el cupo, y volver a inscribirse no duplica la lista', async () => {
  const staff = await staffFixture(scenario, 'cartelera-cancelar');
  const { postId, activityId } = await publishedActivity(scenario, staff, 1);
  await join(staff.worker, activityId).expect(204);
  await join(staff.worker, activityId).expect(204);
  await join(staff.peer, activityId).expect(409);
  const mine = (await boardOf(staff.worker)).find(({ id }) => id === postId)?.activity;
  expect(mine).toMatchObject({ joined: true, seats_left: 0, can_change: true });
  await leave(staff.worker, activityId).expect(204);
  await leave(staff.worker, activityId).expect(204);
  await join(staff.peer, activityId).expect(204);
  await leave(staff.peer, activityId).expect(204);
  await join(staff.worker, activityId).expect(204);
  const activity = (await managedPost(scenario, staff, postId)).activity;
  expect(activity?.taken_seats).toBe(1);
  expect(activity?.attendees.map(({ employee }) => employee.id)).toEqual([staff.workerEmployeeId]);
});

it('la asistencia se registra en la formación, sin aparecer en las pantallas de siempre', async () => {
  let staff = await staffFixture(scenario, 'cartelera-asistencia');
  const { postId, activityId } = await publishedActivity(scenario, staff, null);
  await join(staff.worker, activityId).expect(204);
  for (const [path, person] of [
    ['/v1/hr/trainings', staff.hr],
    ['/v1/hr/me/trainings', staff.worker],
  ] as const) {
    const list = trainingListResponseSchema.parse((await scenario.get(path, person.session)).body);
    expect(ids(list.data)).not.toContain(activityId);
  }
  staff = await afterDays(scenario, staff, 3);
  const version = (await managedPost(scenario, staff, postId)).activity?.version ?? 0;
  const attendance = [{ employee_id: staff.workerEmployeeId, attended: true }];
  const path = `/v1/hr/trainings/${activityId}/actions/attendance`;
  await act(scenario, staff.hr, path, version, { attendance }).expect(204);
  await leave(staff.worker, activityId).expect(409);
  const own = await scenario.get(`${ME}/activities`, staff.worker.session);
  expect(ownActivityListResponseSchema.parse(own.body).data).toContainEqual(
    expect.objectContaining({ id: activityId, status: 'held', attended: true, can_change: false }),
  );
});

it('los cupos no bajan de quienes ya van, y la inscripción no se quita', async () => {
  const staff = await staffFixture(scenario, 'cartelera-cambio');
  const { postId, activityId } = await publishedActivity(scenario, staff, 2);
  await join(staff.worker, activityId).expect(204);
  await join(staff.peer, activityId).expect(204);
  const save = (body: object, version = 1) =>
    scenario.patch(`${POSTS}/${postId}`, staff.hr.session, body, version);
  await save(activityBody(scenario, 1)).expect(409);
  await save(activityBody(scenario, 2, { activity: null })).expect(409);
  const past = { scheduled_on: day(scenario, -1), hours: 2, place: 'Parque', seats: 2 };
  await save(activityBody(scenario, 2, { activity: past })).expect(422);
  await save(activityBody(scenario, 3, { title: 'Caminata corregida' })).expect(204);
  await save(activityBody(scenario, 3)).expect(409);
  const { title, activity } = await managedPost(scenario, staff, postId);
  expect(title).toBe('Caminata corregida');
  expect(activity).toMatchObject({ seats: 3, taken_seats: 2 });
});

it('la imagen es de quien publica y solo se abre mientras la publicación esté vigente', async () => {
  const staff = await staffFixture(scenario, 'cartelera-imagen');
  const wrong = { image_file_id: await availableFile(scenario, staff.hr) };
  await keyedPost(scenario, staff.hr, POSTS, postBody(scenario, wrong)).expect(422);
  const foreign = { image_file_id: await availableImage(scenario, staff.boss) };
  await keyedPost(scenario, staff.hr, POSTS, postBody(scenario, foreign)).expect(422);
  const image = { image_file_id: await availableImage(scenario, staff.hr) };
  const id = await idOf(keyedPost(scenario, staff.hr, POSTS, postBody(scenario, image)));
  const link = `${ME}/board/${id}/image/download-link`;
  await scenario.post(link, staff.worker.session).expect(200);
  await act(scenario, staff.hr, `${POSTS}/${id}/actions/end`, 1).expect(204);
  await scenario.post(link, staff.worker.session).expect(404);
});

it('solo publica Talento humano, y otra empresa no ve ni toca nada', async () => {
  const staff = await staffFixture(scenario, 'cartelera-permiso');
  const { postId, activityId } = await publishedActivity(scenario, staff, 5);
  await scenario.get(POSTS, staff.worker.session).expect(403);
  await keyedPost(scenario, staff.boss, POSTS, postBody(scenario)).expect(403);
  const sst = await scenario.person('cartelera-sst', ['SST', 'COLABORADOR']);
  await keyedPost(scenario, sst, POSTS, postBody(scenario)).expect(403);
  // Sin ficha de colaborador se lee la cartelera, pero no hay a quién inscribir.
  await join(sst, activityId).expect(404);

  const tenantId = scenario.otherTenant.id;
  const other = await scenario.person('cartelera-otra', ['TALENTO_HUMANO', 'COLABORADOR'], {
    tenantId,
  });
  expect(ids(await boardOf(other))).not.toContain(postId);
  expect((await scenario.get(POSTS, other.session)).text).not.toContain(postId);
  await act(scenario, other, `${POSTS}/${postId}/actions/end`, 1).expect(404);
  await scenario.patch(`${POSTS}/${postId}`, other.session, postBody(scenario), 1).expect(404);
  await join(other, activityId).expect(404);
});
