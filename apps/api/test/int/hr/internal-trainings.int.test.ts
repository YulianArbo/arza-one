import {
  internalTrainingListResponseSchema,
  ownInternalTrainingDetailSchema,
  trainingAreasResponseSchema,
  trainingPeopleResponseSchema,
} from '@arza/contracts';
import { beforeAll, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  addLink,
  addQuestions,
  approve,
  detailOf,
  draftBy,
  MINE,
  openMaterial,
  publishedTraining,
  readyDraft,
  receivedBy,
  sessionBody,
  trainingBody,
  TRAININGS,
} from './support/internal-training-fixture.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';
import { act, day, idOf, keyedPost } from './support/wellbeing-fixture.js';

// El recorrido de una capacitación interna (B53): borrador, material, publicación, avance,
// asistencia, cierre y cancelación; permiso denegado y aislamiento entre empresas.

const s = new AccessScenario('capacitaciones internas');
const other = new AccessScenario('capacitaciones de otra empresa');
const REASON = { reason: 'Motivo de prueba' };
let staff: Staff;

beforeAll(async () => {
  staff = await staffFixture(s, 'capacitaciones');
});

const action = (person: Person, id: string, name: string, version: number, body?: object) =>
  act(s, person, `${TRAININGS}/${id}/actions/${name}`, version, body);

async function listed(person: Person): Promise<string[]> {
  const response = await s.get(TRAININGS, person.session).expect(200);
  return internalTrainingListResponseSchema.parse(response.body).data.map(({ id }) => id);
}

it('solo lo ve quien lo carga, y un reintento no lo duplica', async () => {
  const key = uuidv7();
  const create = () => idOf(keyedPost(s, staff.boss, TRAININGS, trainingBody(s), key));
  const id = await create();
  expect(await create()).toBe(id);
  const reused = trainingBody(s, { title: 'Otra capacitación' });
  await keyedPost(s, staff.boss, TRAININGS, reused, key).expect(409);
  expect(await listed(staff.boss)).toContain(id);
  expect(await listed(staff.hr)).not.toContain(id);
  await s.get(`${TRAININGS}/${id}`, staff.hr.session).expect(404);
  expect(await receivedBy(s, staff.worker, id)).toBeUndefined();
  const draft = await detailOf(s, staff.boss, id);
  expect(draft).toMatchObject({ stage: 'draft', figures: { people: 2, pending: 2 } });
  expect(draft.code).toMatch(/^FOR-\d{4}-\d{4}$/u);
});

it('no se publica sin material, con cuatro preguntas ni con la fecha pasada', async () => {
  const id = await draftBy(s, staff.boss);
  await action(staff.boss, id, 'publish', 1).expect(422);
  await addLink(s, staff.boss, id, 1).expect(201);
  await addQuestions(s, id, 4);
  const four = await action(staff.boss, id, 'publish', 2).expect(422);
  expect(four.text).toContain('5 preguntas');
  await addQuestions(s, id, 1);
  await s.inTenant((tx) =>
    tx.hrTraining.update({ where: { id }, data: { dueOn: new Date('2020-01-01') } }),
  );
  await action(staff.boss, id, 'publish', 3).expect(422);
  await keyedPost(s, staff.boss, TRAININGS, trainingBody(s, { due_on: day(s, -1) })).expect(422);
});

it('el material es un archivo propio y revisado, o un enlace https', async () => {
  const id = await draftBy(s, staff.boss);
  const foreign = { file_id: await availableFile(s, staff.worker) };
  await addLink(s, staff.boss, id, 1, foreign).expect(422);
  await addLink(s, staff.boss, id, 1, { url: 'http://videos.example.com' }).expect(422);
  const file = { file_id: await availableFile(s, staff.boss) };
  const materialId = await idOf(addLink(s, staff.boss, id, 1, file));
  await addLink(s, staff.boss, id, 1).expect(409);
  const link = `${TRAININGS}/${id}/materials/${materialId}/download-link`;
  await s.post(link, staff.boss.session).expect(200);
  await s.post(link, staff.hr.session).expect(404);
  const path = `${TRAININGS}/${id}/evidence/download-link`;
  await s.post(path, staff.boss.session).expect(404);
  await s.inTenant(async (tx) => {
    const rows = Array.from({ length: 19 }, (_, index) => ({
      tenantId: s.tenant.id,
      trainingId: id,
      title: 'Otro material',
      url: 'https://videos.example.com',
      position: index + 2,
    }));
    await tx.hrTrainingMaterial.createMany({ data: rows });
  });
  await addLink(s, staff.boss, id, 2).expect(409);
});

/** Personas avisadas por cada evento de una capacitación, en su orden. */
async function notified(trainingId: string): Promise<(readonly [string, unknown])[]> {
  const events = await s.inTenant((tx) =>
    tx.outboxEvent.findMany({
      where: { eventType: { startsWith: 'hr.training.' } },
      orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
    }),
  );
  return events
    .map(({ eventType, payload }) => ({ eventType, ...(payload as Record<string, unknown>) }))
    .filter((event) => 'training_id' in event && event.training_id === trainingId)
    .map((event) => [event.eventType, 'recipients' in event ? event.recipients : []] as const);
}

it('al publicar avisa; recordar llega solo a quien falta y una vez al día', async () => {
  const chosen = { audience: 'people', employee_ids: [staff.workerEmployeeId] };
  const training = await publishedTraining(s, staff.boss, trainingBody(s, chosen));
  expect(await notified(training.id)).toEqual([['hr.training.assigned', [staff.worker.id]]]);

  // Al ampliar el alcance solo se avisa a quien le llega por primera vez.
  const path = `${TRAININGS}/${training.id}`;
  await s.patch(path, staff.boss.session, trainingBody(s), 3).expect(204);
  expect((await notified(training.id))[1]).toEqual(['hr.training.assigned', [staff.peer.id]]);

  await approve(s, training.id, staff.peerEmployeeId);
  await action(staff.hr, training.id, 'remind', 4).expect(404);
  await action(staff.peer, training.id, 'remind', 4).expect(404);
  await action(staff.boss, training.id, 'remind', 4).expect(204);
  expect((await notified(training.id))[2]).toEqual(['hr.training.reminded', [staff.worker.id]]);
  expect((await detailOf(s, staff.boss, training.id)).last_reminded_on).toBe(day(s));
  await action(staff.boss, training.id, 'remind', 5).expect(409);

  const yesterday = new Date(s.clock.now().getTime() - 24 * 60 * 60 * 1000);
  await s.inTenant((tx) =>
    tx.hrTraining.update({ where: { id: training.id }, data: { lastReminderAt: yesterday } }),
  );
  await approve(s, training.id, staff.workerEmployeeId);
  await action(staff.boss, training.id, 'remind', 5).expect(409);
  const draft = await readyDraft(s, staff.boss);
  await action(staff.boss, draft.id, 'remind', 2).expect(409);
});

it('abrir todo el material activa el cuestionario y deja a la persona en curso', async () => {
  const file = { file_id: await availableFile(s, staff.boss) };
  const training = await publishedTraining(s, staff.boss, trainingBody(s), file);
  const before = await receivedBy(s, staff.worker, training.id);
  expect(before).toMatchObject({ status: 'pending', quiz_ready: false, overdue: false });
  const opened = await openMaterial(s, staff.worker, training).expect(200);
  expect(opened.body).toHaveProperty('expires_at', expect.any(String));
  await openMaterial(s, staff.worker, training).expect(200);

  const response = await s.get(`${MINE}/${training.id}`, staff.worker.session).expect(200);
  const own = ownInternalTrainingDetailSchema.parse(response.body);
  expect(own).toMatchObject({ status: 'in_progress', quiz_ready: true });
  expect(own.materials).toMatchObject([{ kind: 'file', opened: true }]);
  const { people, figures } = await detailOf(s, staff.boss, training.id);
  expect(figures).toEqual({ people: 2, approved: 0, in_progress: 1, pending: 1 });
  expect(people.find(({ employee }) => employee.id === staff.workerEmployeeId)).toMatchObject({
    opened_materials: 1,
    status: 'in_progress',
  });
  // Quien la carga no la recibe ni abre el material por esa vía.
  await openMaterial(s, staff.boss, training).expect(404);
  await action(staff.boss, training.id, 'attendance', 3, {
    evidence_file_id: await availableFile(s, staff.boss),
    attendance: [{ employee_id: staff.workerEmployeeId, attended: true }],
  }).expect(409);
});

it('publicada, el cuestionario y la modalidad no cambian; el material y el alcance sí', async () => {
  const training = await publishedTraining(s, staff.boss);
  const path = `${TRAININGS}/${training.id}`;
  await approve(s, training.id, staff.peerEmployeeId);
  const patch = (body: object, version: number) => s.patch(path, staff.boss.session, body, version);
  const quiz = {
    pass_score: 50,
    max_attempts: 2,
    time_limit_minutes: null,
    shuffle: true,
    show_answers: true,
    adherence_goal: 80,
  };
  await patch(trainingBody(s, { quiz }), 3).expect(409);
  await patch(sessionBody(s), 3).expect(409);
  await action(staff.boss, training.id, 'publish', 3).expect(409);
  const material = `${path}/materials/${training.materialId}`;
  await remove(material, 3).expect(409);
  await addLink(s, staff.boss, training.id, 3, { url: 'https://videos.example.com/2' }).expect(201);
  await remove(material, 4).expect(204);
  await remove(material, 5).expect(404);
  const chosen = { audience: 'people', employee_ids: [staff.workerEmployeeId] };
  await patch(trainingBody(s, chosen), 5).expect(204);
  // Salió del alcance, pero ya había aprobado.
  expect((await receivedBy(s, staff.peer, training.id))?.status).toBe('approved');
  expect((await detailOf(s, staff.boss, training.id)).figures).toMatchObject({
    people: 2,
    approved: 1,
  });
});

it('vencida se sigue viendo; al cerrarla las cifras quedan fijas', async () => {
  const training = await publishedTraining(s, staff.boss);
  await openMaterial(s, staff.worker, training).expect(200);
  await approve(s, training.id, staff.peerEmployeeId);
  await s.inTenant((tx) =>
    tx.hrTraining.update({
      where: { id: training.id },
      data: { dueOn: new Date('2020-01-01') },
    }),
  );
  expect(await receivedBy(s, staff.worker, training.id)).toMatchObject({ overdue: true });
  expect(await receivedBy(s, staff.peer, training.id)).toMatchObject({ overdue: false });

  // Talento humano la ve y la puede cerrar, pero no cambiarla.
  expect(await listed(staff.hr)).toContain(training.id);
  await action(staff.hr, training.id, 'cancel', 4, REASON).expect(404);
  await action(staff.peer, training.id, 'close', 4).expect(404);
  await action(staff.hr, training.id, 'close', 3).expect(409);
  await action(staff.hr, training.id, 'close', 4).expect(204);
  await action(staff.boss, training.id, 'close', 5).expect(409);
  await action(staff.boss, training.id, 'cancel', 5, REASON).expect(409);
  const closed = await detailOf(s, staff.boss, training.id);
  expect(closed).toMatchObject({ stage: 'closed', figures: { people: 2, approved: 1 } });
  const own = await receivedBy(s, staff.worker, training.id);
  expect(own).toMatchObject({ status: 'not_completed', quiz_ready: false, overdue: false });
  await openMaterial(s, staff.worker, training).expect(200);
});

/** DELETE con If-Match. */
function remove(path: string, version: number) {
  return s.remove(path, staff.boss.session, version);
}

it('los convocados quedan fijos y la asistencia exige soporte desde el día', async () => {
  const tomorrow = sessionBody(s, { scheduled_on: day(s, 1) });
  const training = await publishedTraining(s, staff.boss, tomorrow);
  const evidence = { evidence_file_id: await availableFile(s, staff.boss) };
  const mark = (employeeId: string, attended: boolean) => ({
    ...evidence,
    attendance: [{ employee_id: employeeId, attended }],
  });
  const record = (body: object, version: number) =>
    action(staff.boss, training.id, 'attendance', version, body);
  await record(mark(staff.workerEmployeeId, true), 3).expect(422);
  await s.patch(`${TRAININGS}/${training.id}`, staff.boss.session, sessionBody(s), 3).expect(204);
  const unsupported = { ...mark(staff.workerEmployeeId, true), evidence_file_id: null };
  await record(unsupported, 4).expect(422);
  await record(mark(staff.bossEmployeeId, true), 4).expect(404);
  await record(mark(staff.workerEmployeeId, true), 4).expect(204);
  expect(await receivedBy(s, staff.worker, training.id)).toMatchObject({
    attended: true,
    quiz_ready: true,
    status: 'in_progress',
  });
  expect(await receivedBy(s, staff.peer, training.id)).toMatchObject({
    attended: null,
    quiz_ready: false,
  });
  await s.patch(`${TRAININGS}/${training.id}`, staff.boss.session, tomorrow, 5).expect(409);
  await approve(s, training.id, staff.workerEmployeeId);
  await record(mark(staff.workerEmployeeId, false), 5).expect(409);
  const link = `${TRAININGS}/${training.id}/evidence/download-link`;
  await s.post(link, staff.boss.session).expect(200);

  // Cambiar el alcance saca solo a quien no ha asistido ni aprobado.
  const chosen = { audience: 'people', employee_ids: [staff.workerEmployeeId] };
  const body = sessionBody(s, chosen);
  await s.patch(`${TRAININGS}/${training.id}`, staff.boss.session, body, 5).expect(204);
  expect(await receivedBy(s, staff.peer, training.id)).toBeUndefined();
  expect((await receivedBy(s, staff.worker, training.id))?.status).toBe('approved');
});

it('exige motivo; la persona deja de tenerla pendiente y no abre el material', async () => {
  const training = await publishedTraining(s, staff.boss);
  await openMaterial(s, staff.worker, training).expect(200);
  await action(staff.boss, training.id, 'cancel', 3, {}).expect(422);
  await action(staff.boss, training.id, 'cancel', 3, REASON).expect(204);
  expect(await receivedBy(s, staff.worker, training.id)).toMatchObject({ stage: 'cancelled' });
  expect(await receivedBy(s, staff.peer, training.id)).toBeUndefined();
  await openMaterial(s, staff.worker, training).expect(404);
  await addLink(s, staff.boss, training.id, 4).expect(409);
});

it('el jefe ve a su gente, y la nota solo de lo que él cargó', async () => {
  const training = await publishedTraining(s, staff.boss);
  await approve(s, training.id, staff.workerEmployeeId, 85);
  const company = trainingBody(s, { audience: 'company' });
  const general = await publishedTraining(s, staff.hr, company);
  await approve(s, general.id, staff.workerEmployeeId, 95);
  const response = await s.get(`${TRAININGS}/people`, staff.boss.session).expect(200);
  const worker = trainingPeopleResponseSchema
    .parse(response.body)
    .data.find(({ employee }) => employee.id === staff.workerEmployeeId);
  const scoreOf = (id: string) => worker?.trainings.find((one) => one.id === id);
  expect(scoreOf(training.id)).toMatchObject({ status: 'approved', score: 85 });
  expect(scoreOf(general.id)).toMatchObject({ status: 'approved', score: null });

  await s.get(`${TRAININGS}/areas`, staff.boss.session).expect(403);
  const areas = await s.get(`${TRAININGS}/areas`, staff.hr.session).expect(200);
  const { data } = trainingAreasResponseSchema.parse(areas.body);
  expect(data).toMatchObject([{ people: 3, assigned: 3, approved: 1 }]);
});

it('sin el permiso de colaborador responde 403', async () => {
  const outsider = await s.person('sin-permiso', ['COMERCIAL']);
  await s.get(TRAININGS, outsider.session).expect(403);
  await keyedPost(s, outsider, TRAININGS, trainingBody(s)).expect(403);
  await s.get(MINE, outsider.session).expect(403);
});

it('otra empresa no la ve, la cambia ni la recibe', async () => {
  const training = await readyDraft(s, staff.boss);
  const { boss } = await staffFixture(other, 'capacitaciones-ajenas');
  const path = `${TRAININGS}/${training.id}`;
  await other.get(path, boss.session).expect(404);
  await other.get(`${MINE}/${training.id}`, boss.session).expect(404);
  await act(other, boss, `${path}/actions/publish`, 2).expect(404);
  await other.patch(path, boss.session, trainingBody(other), 2).expect(404);
  const chosen = { audience: 'people', employee_ids: [staff.workerEmployeeId] };
  await keyedPost(other, boss, TRAININGS, trainingBody(other, chosen)).expect(404);
});

it('las rutas de formación de siempre no muestran ni cambian una capacitación interna', async () => {
  const training = await publishedTraining(s, staff.boss);
  const list = await s.get('/v1/hr/trainings', staff.hr.session).expect(200);
  expect(JSON.stringify(list.body)).not.toContain(training.id);
  const mine = await s.get('/v1/hr/me/trainings', staff.worker.session).expect(200);
  expect(JSON.stringify(mine.body)).not.toContain(training.id);
  const path = `/v1/hr/trainings/${training.id}/actions/cancel`;
  await act(s, staff.hr, path, 3, REASON).expect(404);
});
