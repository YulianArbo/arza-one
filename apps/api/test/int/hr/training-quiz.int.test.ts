import {
  personAttemptsResponseSchema,
  trainingAttemptSchema,
  type QuizRules,
} from '@arza/contracts';
import { beforeAll, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';

import { runTrainingWork } from '../../../src/modules/hr/index.js';
import { samplePdf, storage } from '../doc/support/file-scenario.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { MINUTE } from '../iam/support/iam-fixtures.js';
import { tenantWorkerDatabase } from '../support/integration-database.js';
import {
  detailOf,
  MINE,
  openMaterial,
  receivedBy,
  sessionBody,
  trainingBody,
  TRAININGS,
  type PublishedTraining,
} from './support/internal-training-fixture.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';
import {
  answerQuiz,
  answersFor,
  attemptSeen,
  publishedQuiz,
  quizOf,
  startAttempt,
  startCall,
  submitCall,
} from './support/training-quiz-fixture.js';
import { act } from './support/wellbeing-fixture.js';

// Responder el cuestionario de una capacitación interna (B53, paso 7). Nueve puntos en seis
// preguntas: selección única 2, relacionar 3 y las demás 1.

const s = new AccessScenario('cuestionario de capacitaciones');
const other = new AccessScenario('cuestionario de otra empresa');
const RULES: QuizRules = {
  pass_score: 80,
  max_attempts: 2,
  time_limit_minutes: null,
  shuffle: true,
  show_answers: true,
  adherence_goal: 80,
};
const SECRET = /Explicación reservada|"is_correct":(?:true|false)|"correct":\[/u;
let staff: Staff;

beforeAll(async () => {
  staff = await staffFixture(s, 'cuestionario');
});

const withRules = (quiz: Partial<QuizRules>) =>
  publishedQuiz(s, staff.boss, trainingBody(s, { quiz: { ...RULES, ...quiz } }));

const close = (training: PublishedTraining, version = training.version) =>
  act(s, staff.boss, `${TRAININGS}/${training.id}/actions/close`, version);

it('se activa con todo el material abierto y nada de lo que sale trae las correctas', async () => {
  const training = await withRules({});
  await startCall(s, staff.worker, training).expect(409);
  expect(await quizOf(s, staff.worker, training)).toMatchObject({
    questions: 6,
    attempts_left: 2,
    can_start: false,
  });
  await openMaterial(s, staff.worker, training).expect(200);
  expect((await quizOf(s, staff.worker, training)).can_start).toBe(true);
  const response = await startCall(s, staff.worker, training).expect(200);
  expect(response.text).not.toMatch(SECRET);
  const attempt = trainingAttemptSchema.parse(response.body);
  expect(attempt).toMatchObject({ number: 1, answered: 0, result: null, expires_at: null });
  expect(attempt.questions.map(({ kind }) => kind).sort()).toEqual(
    ['complete', 'match', 'multiple', 'order', 'single', 'true_false'].sort(),
  );
  // Pedirlo otra vez devuelve el mismo: no gasta otro intento.
  const again = trainingAttemptSchema.parse((await startCall(s, staff.worker, training)).body);
  expect(again.id).toBe(attempt.id);
  const detail = await s.get(`${MINE}/${training.id}`, staff.worker.session).expect(200);
  expect(detail.text).not.toMatch(SECRET);
});

it('guarda lo respondido y sigue donde iba; solo acepta opciones de ese intento', async () => {
  const training = await withRules({});
  const attempt = await startAttempt(s, staff.worker, training);
  const path = `${MINE}/${training.id}/attempts/${attempt.id}`;
  const { answers } = answersFor(attempt);
  const save = (body: object) => s.patch(path, staff.worker.session, body);
  const saved = await save({ answers: answers.slice(0, 2) }).expect(200);
  expect(saved.text).not.toMatch(SECRET);
  const resumed = await attemptSeen(s, staff.worker, training, attempt.id);
  expect(resumed.answered).toBe(2);
  const selected = resumed.questions.slice(0, 2).map((question) => question.selected);
  expect(selected).toEqual(answers.slice(0, 2).map((answer) => answer.selected));
  expect(resumed.questions.map(({ id }) => id)).toEqual(attempt.questions.map(({ id }) => id));

  const [first] = answers;
  await save({ answers: [{ ...first, selected: [uuidv7()] }] }).expect(422);
  await save({ answers: [{ question_id: uuidv7(), selected: [] }] }).expect(422);
  await s.patch(path, staff.peer.session, { answers }).expect(404);
  // Lo guardado antes cuenta al enviar solo el resto.
  const rest = { answers: answers.slice(2) };
  const done = await submitCall(s, staff.worker, training, attempt.id, rest).expect(200);
  expect(trainingAttemptSchema.parse(done.body).result).toMatchObject({ score: 100, passed: true });
});

it('aprueba con la nota justa; ve las correctas y ya no responde más', async () => {
  // Sin las dos de un punto quedan 7 de 9: 78 %.
  const training = await withRules({ pass_score: 78 });
  const attempt = await answerQuiz(s, staff.worker, training, ['multiple', 'true_false']);
  expect(attempt.questions).toEqual([]);
  expect(attempt.result).toMatchObject({ score: 78, earned_points: 7, total_points: 9 });
  expect(attempt.result?.passed).toBe(true);
  const review = attempt.result?.review ?? [];
  expect(review.filter((one) => one.is_correct === true)).toHaveLength(4);
  expect(review.some(({ explanation }) => explanation === 'Explicación reservada')).toBe(true);
  expect(await receivedBy(s, staff.worker, training.id)).toMatchObject({
    status: 'approved',
    score: 78,
  });
  await startCall(s, staff.worker, training).expect(409);

  const strict = await withRules({ pass_score: 79 });
  const failed = await answerQuiz(s, staff.worker, strict, ['multiple', 'true_false']);
  expect(failed.result).toMatchObject({ score: 78, passed: false });
});

it('quien no aprueba ve las correctas solo cuando la capacitación cierra', async () => {
  const training = await withRules({});
  const attempt = await answerQuiz(s, staff.worker, training, ['match']);
  expect(attempt.result).toMatchObject({ score: 67, passed: false });
  expect(JSON.stringify(attempt)).not.toMatch(SECRET);
  await close(training).expect(204);
  const seen = await attemptSeen(s, staff.worker, training, attempt.id);
  expect(JSON.stringify(seen)).toMatch(SECRET);

  const reserved = await withRules({ show_answers: false });
  const passed = await answerQuiz(s, staff.worker, reserved);
  expect(passed.result?.passed).toBe(true);
  expect(JSON.stringify(passed)).not.toMatch(SECRET);
});

it('enviar dos veces no gasta dos intentos; cuenta la mejor nota y se puede habilitar otro', async () => {
  const training = await withRules({});
  const first = await answerQuiz(s, staff.worker, training, ['match']);
  const again = await submitCall(s, staff.worker, training, first.id).expect(200);
  expect(trainingAttemptSchema.parse(again.body).result?.score).toBe(67);
  expect((await quizOf(s, staff.worker, training)).attempts_left).toBe(1);

  const path = `${TRAININGS}/${training.id}/actions/grant-attempt`;
  const body = { employee_id: staff.workerEmployeeId };
  await act(s, staff.boss, path, training.version, body).expect(409);
  await answerQuiz(s, staff.worker, training, ['match', 'single']);
  expect(await quizOf(s, staff.worker, training)).toMatchObject({
    attempts_left: 0,
    can_start: false,
    attempts: [{ score: 67 }, { score: 44 }],
  });
  await startCall(s, staff.worker, training).expect(409);
  const person = (await detailOf(s, staff.boss, training.id)).people.find(
    ({ employee }) => employee.id === staff.workerEmployeeId,
  );
  expect(person).toMatchObject({ attempts: 2, can_grant_attempt: true, score: 67 });

  // Solo lo habilita quien la cargó, y solo a quien la recibe.
  await act(s, staff.hr, path, training.version, body).expect(404);
  const stranger = { employee_id: staff.bossEmployeeId };
  await act(s, staff.boss, path, training.version, stranger).expect(404);
  await act(s, staff.boss, path, training.version, body).expect(204);
  expect((await quizOf(s, staff.worker, training)).can_start).toBe(true);
  expect((await answerQuiz(s, staff.worker, training)).result?.score).toBe(100);

  // Las respuestas las ven quien la cargó y Talento humano.
  const attempts = `${TRAININGS}/${training.id}/people/${staff.workerEmployeeId}/attempts`;
  for (const viewer of [staff.boss, staff.hr]) {
    const response = await s.get(attempts, viewer.session).expect(200);
    const { data } = personAttemptsResponseSchema.parse(response.body);
    expect(data.map(({ score }) => score)).toEqual([67, 44, 100]);
    expect(data[0]?.review.some((one) => one.is_correct === false)).toBe(true);
  }
  await s.get(attempts, staff.worker.session).expect(404);
  await s
    .get(attempts.replace(staff.workerEmployeeId, staff.bossEmployeeId), staff.boss.session)
    .expect(404);
});

it('sin límite de intentos no hay cuántos quedan', async () => {
  const training = await withRules({ max_attempts: null });
  await answerQuiz(s, staff.worker, training, ['match']);
  const quiz = await quizOf(s, staff.worker, training);
  expect(quiz).toMatchObject({ attempts_left: null, can_start: true });
});

it('en una sesión se activa al registrar la asistencia', async () => {
  const training = await publishedQuiz(s, staff.boss, sessionBody(s));
  await startCall(s, staff.worker, training).expect(409);
  const body = {
    evidence_file_id: await availableFile(s, staff.boss),
    attendance: [{ employee_id: staff.workerEmployeeId, attended: true }],
  };
  const path = `${TRAININGS}/${training.id}/actions/attendance`;
  await act(s, staff.boss, path, training.version, body).expect(204);
  await startCall(s, staff.worker, training).expect(200);
  await startCall(s, staff.peer, training).expect(409);
});

it('quien la cargó, otra empresa y quien no tiene el permiso no responden', async () => {
  const training = await withRules({});
  await startCall(s, staff.boss, training).expect(404);
  const { worker } = await staffFixture(other, 'cuestionario-ajeno');
  await startCall(other, worker, training).expect(404);
  const outsider = await s.person('sin-permiso', ['COMERCIAL']);
  await startCall(s, outsider, training).expect(403);
});

it('al cerrar o cancelar se califica lo que estaba a medias', async () => {
  const training = await withRules({});
  const attempt = await startAttempt(s, staff.worker, training);
  const path = `${MINE}/${training.id}/attempts/${attempt.id}`;
  const { answers } = answersFor(attempt, ['order']);
  await s.patch(path, staff.worker.session, { answers }).expect(200);
  await close(training).expect(204);
  const seen = await attemptSeen(s, staff.worker, training, attempt.id);
  expect(seen.result).toMatchObject({ score: 89, passed: true });
  await startCall(s, staff.worker, training).expect(409);

  const cancelled = await withRules({});
  const open = await startAttempt(s, staff.worker, cancelled);
  const reason = { reason: 'Motivo de prueba' };
  const cancel = `${TRAININGS}/${cancelled.id}/actions/cancel`;
  await act(s, staff.boss, cancel, cancelled.version, reason).expect(204);
  const late = await submitCall(s, staff.worker, cancelled, open.id, answersFor(open)).expect(200);
  expect(trainingAttemptSchema.parse(late.body).result?.score).toBe(0);
});

it('el tiempo lo mide el servidor y se califica con lo guardado', async () => {
  const training = await withRules({ time_limit_minutes: 10 });
  const attempt = await startAttempt(s, staff.worker, training);
  const start = new Date(attempt.started_at).getTime();
  expect(attempt.expires_at).toBe(new Date(start + 10 * MINUTE).toISOString());
  expect(attempt.seconds_left).toBe(600);
  const { answers } = answersFor(attempt);
  const path = `${MINE}/${training.id}/attempts/${attempt.id}`;
  const some = answers.filter((_, index) => attempt.questions[index]?.kind === 'match');
  await s.patch(path, staff.worker.session, { answers: some }).expect(200);
  const peer = await startAttempt(s, staff.peer, training);

  s.clock.advance(10 * MINUTE);
  const late = await submitCall(s, staff.worker, training, attempt.id, { answers }).expect(200);
  const { result, seconds_left: left } = trainingAttemptSchema.parse(late.body);
  expect(left).toBeNull();
  expect(result).toMatchObject({ score: 33, submitted_at: attempt.expires_at });

  // El de quien no volvió lo cierra el worker, una sola vez.
  const work = () =>
    runTrainingWork({
      database: tenantWorkerDatabase(s.tenant.id),
      clock: s.clock,
      storage: storage(),
      convertHtml: async () => Promise.resolve(samplePdf('Informe de prueba')),
    });
  expect((await work()).attempts).toBe(1);
  expect((await work()).attempts).toBe(0);
  const settled = await attemptSeen(s, staff.peer, training, peer.id);
  expect(settled.result).toMatchObject({ score: 0, submitted_at: peer.expires_at });
});
