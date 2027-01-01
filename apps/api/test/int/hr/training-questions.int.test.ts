import {
  trainingQuestionListResponseSchema,
  type SaveTrainingQuestion,
  type TrainingQuestion,
} from '@arza/contracts';
import { beforeAll, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';

import { putVersioned } from '../fin/support/ledger-steps.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { auditActions } from '../iam/support/iam-fixtures.js';
import { addLink, detailOf, draftBy, TRAININGS } from './support/internal-training-fixture.js';
import { staffFixture, type Staff } from './support/people-fixture.js';
import {
  addQuestion,
  answerQuiz,
  publishedQuiz,
  SIX_KINDS,
} from './support/training-quiz-fixture.js';
import { act, idOf, keyedPost } from './support/wellbeing-fixture.js';

// Preguntas de una capacitación interna (B53, paso 7): solo las cambia quien la carga y mientras sea
// borrador; para corregir una publicada se hace una copia.

const s = new AccessScenario('preguntas de capacitaciones');
const other = new AccessScenario('preguntas de otra empresa');
const SINGLE: SaveTrainingQuestion = {
  kind: 'single',
  prompt: 'Pregunta corregida',
  points: 3,
  explanation: null,
  options: ['Uno', 'Dos'],
  correct: 0,
};
let staff: Staff;

beforeAll(async () => {
  staff = await staffFixture(s, 'preguntas');
});

async function questionsOf(person: Person, id: string): Promise<TrainingQuestion[]> {
  const response = await s.get(`${TRAININGS}/${id}/questions`, person.session).expect(200);
  return trainingQuestionListResponseSchema.parse(response.body).data;
}

it('se agregan, corrigen, ordenan y quitan; cada cambio sube la versión', async () => {
  const id = await draftBy(s, staff.boss);
  for (const [index, question] of SIX_KINDS.entries()) {
    await addQuestion(s, staff.boss, id, index + 1, question).expect(201);
  }
  const added = await questionsOf(staff.boss, id);
  expect(added.map(({ content }) => content)).toEqual(SIX_KINDS);
  expect(added.map(({ position }) => position)).toEqual([1, 2, 3, 4, 5, 6]);
  await addQuestion(s, staff.boss, id, 1, SINGLE).expect(409);

  const path = `${TRAININGS}/${id}/questions`;
  const [first, second] = added;
  if (first === undefined || second === undefined) throw new Error('Faltan preguntas');
  const body = { content: SINGLE };
  await s.patch(`${path}/${first.id}`, staff.boss.session, body, 7).expect(204);
  await s.patch(`${path}/${uuidv7()}`, staff.boss.session, body, 8).expect(404);
  await s.remove(`${path}/${second.id}`, staff.boss.session, 8).expect(204);
  await s.remove(`${path}/${second.id}`, staff.boss.session, 9).expect(404);

  const left = (await questionsOf(staff.boss, id)).map((question) => question.id);
  const order = (ids: readonly string[]) =>
    putVersioned(s, `${path}/order`, staff.boss, { question_ids: ids }, 9);
  await order(left.slice(1)).expect(422);
  await order([...left.slice(1), left[1] ?? '']).expect(422);
  const reversed = [...left].reverse();
  await order(reversed).expect(204);
  const final = await questionsOf(staff.boss, id);
  expect(final.map((question) => question.id)).toEqual(reversed);
  expect(final.at(-1)?.content).toEqual(SINGLE);
  expect((await detailOf(s, staff.boss, id)).questions).toBe(5);
  expect(await auditActions(s.db, s.tenant.id, id)).toEqual(
    expect.arrayContaining([
      'hr.internal_training.question_add:success',
      'hr.internal_training.question_update:success',
      'hr.internal_training.question_order:success',
      'hr.internal_training.question_remove:success',
    ]),
  );
});

it('con cuatro no se publica y con cinco sí; publicada no cambia', async () => {
  const id = await draftBy(s, staff.boss);
  await addLink(s, staff.boss, id, 1).expect(201);
  for (const [index, question] of SIX_KINDS.slice(0, 4).entries()) {
    await addQuestion(s, staff.boss, id, index + 2, question).expect(201);
  }
  const publish = `${TRAININGS}/${id}/actions/publish`;
  await act(s, staff.boss, publish, 6).expect(422);
  await addQuestion(s, staff.boss, id, 6, SIX_KINDS[4] ?? SINGLE).expect(201);
  await act(s, staff.boss, publish, 7).expect(204);
  await addQuestion(s, staff.boss, id, 8, SINGLE).expect(409);
});

it('nadie más las ve ni las cambia', async () => {
  const id = await draftBy(s, staff.boss);
  const path = `${TRAININGS}/${id}/questions`;
  for (const person of [staff.worker, staff.hr]) {
    await s.get(path, person.session).expect(404);
    await addQuestion(s, person, id, 1, SINGLE).expect(404);
  }
  const outsider = await s.person('sin-permiso', ['COMERCIAL']);
  await s.get(path, outsider.session).expect(403);
  const { boss } = await staffFixture(other, 'preguntas-ajenas');
  await other.get(path, boss.session).expect(404);
  await addQuestion(other, boss, id, 1, SINGLE).expect(404);
  // Publicada, la persona que la recibe tampoco las consulta por esta vía.
  const training = await publishedQuiz(s, staff.boss);
  await s.get(`${TRAININGS}/${training.id}/questions`, staff.worker.session).expect(404);
  expect(await questionsOf(staff.hr, training.id)).toHaveLength(6);
  await addQuestion(s, staff.hr, training.id, training.version, SINGLE).expect(404);
});

it('una copia es un borrador con lo mismo, sin personas ni notas', async () => {
  const training = await publishedQuiz(s, staff.boss);
  await answerQuiz(s, staff.worker, training);
  const path = `${TRAININGS}/${training.id}/actions/copy`;
  await act(s, staff.boss, `${TRAININGS}/${training.id}/actions/close`, training.version).expect(
    204,
  );
  await keyedPost(s, staff.hr, path).expect(404);
  const key = uuidv7();
  const copyId = await idOf(keyedPost(s, staff.boss, path, {}, key));
  expect(await idOf(keyedPost(s, staff.boss, path, {}, key))).toBe(copyId);
  const copy = await detailOf(s, staff.boss, copyId);
  const source = await detailOf(s, staff.boss, training.id);
  expect(copy).toMatchObject({
    stage: 'draft',
    title: source.title,
    questions: 6,
    figures: { approved: 0, in_progress: 0 },
  });
  expect(copy.code).not.toBe(source.code);
  expect(copy.materials).toHaveLength(1);
  const contents = (await questionsOf(staff.boss, copyId)).map(({ content }) => content);
  expect(contents).toEqual(SIX_KINDS);
  await addQuestion(s, staff.boss, copyId, 1, SINGLE).expect(201);
});
