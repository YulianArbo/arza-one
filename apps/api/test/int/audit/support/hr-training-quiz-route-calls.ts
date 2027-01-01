import type request from 'supertest';

import { runTrainingWork } from '../../../../src/modules/hr/index.js';
import { samplePdf, storage } from '../../doc/support/file-scenario.js';
import { putVersioned } from '../../fin/support/ledger-steps.js';
import {
  draftBy,
  MINE,
  publishedTraining,
  TRAININGS,
} from '../../hr/support/internal-training-fixture.js';
import {
  addQuestion,
  answerQuiz,
  answersFor,
  publishedQuiz,
  SIX_KINDS,
  startAttempt,
  submitCall,
} from '../../hr/support/training-quiz-fixture.js';
import { act, idOf, keyedPost, sharedStaff } from '../../hr/support/wellbeing-fixture.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { tenantWorkerDatabase } from '../../support/integration-database.js';

// Rutas del cuestionario y del informe que escriben (B53, paso 7), para el recorrido de auditoría.

type RouteCall = (scenario: AccessScenario) => Promise<{ readonly test: request.Test }>;

const [CONTENT = {}] = SIX_KINDS;

/** Un borrador con una pregunta (versión 2). */
async function draftWithQuestion(s: AccessScenario, boss: Person) {
  const id = await draftBy(s, boss);
  const questionId = await idOf(addQuestion(s, boss, id, 1, CONTENT));
  return { id, questionId, path: `${TRAININGS}/${id}/questions` };
}

/** Una capacitación cerrada con el PDF de su informe. */
export async function reportReady(s: AccessScenario): Promise<string> {
  const { boss } = await sharedStaff(s);
  const { id } = await publishedTraining(s, boss);
  await act(s, boss, `${TRAININGS}/${id}/actions/close`, 3).expect(204);
  await runTrainingWork({
    database: tenantWorkerDatabase(s.tenant.id),
    clock: s.clock,
    storage: storage(),
    convertHtml: async () => Promise.resolve(samplePdf()),
  });
  return id;
}

export const HR_TRAINING_QUIZ_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/internal-trainings/{id}/questions': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: addQuestion(s, boss, await draftBy(s, boss), 1, CONTENT) };
  },
  'PUT /v1/hr/internal-trainings/{id}/questions/order': async (s) => {
    const { boss } = await sharedStaff(s);
    const { path, questionId } = await draftWithQuestion(s, boss);
    const body = { question_ids: [questionId] };
    return { test: putVersioned(s, `${path}/order`, boss, body, 2) };
  },
  'PATCH /v1/hr/internal-trainings/{id}/questions/{questionId}': async (s) => {
    const { boss } = await sharedStaff(s);
    const { path, questionId } = await draftWithQuestion(s, boss);
    return { test: s.patch(`${path}/${questionId}`, boss.session, { content: CONTENT }, 2) };
  },
  'DELETE /v1/hr/internal-trainings/{id}/questions/{questionId}': async (s) => {
    const { boss } = await sharedStaff(s);
    const { path, questionId } = await draftWithQuestion(s, boss);
    return { test: s.remove(`${path}/${questionId}`, boss.session, 2) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/copy': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: keyedPost(s, boss, `${TRAININGS}/${await draftBy(s, boss)}/actions/copy`) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/grant-attempt': async (s) => {
    const { boss, worker, workerEmployeeId } = await sharedStaff(s);
    const training = await publishedQuiz(s, boss);
    await answerQuiz(s, worker, training, ['match']);
    await answerQuiz(s, worker, training, ['match']);
    const path = `${TRAININGS}/${training.id}/actions/grant-attempt`;
    return { test: act(s, boss, path, training.version, { employee_id: workerEmployeeId }) };
  },
  'PATCH /v1/hr/internal-trainings/{id}/observations': async (s) => {
    const { boss } = await sharedStaff(s);
    const { id, version } = await publishedTraining(s, boss);
    const body = { observations: 'Observación de prueba' };
    return { test: s.patch(`${TRAININGS}/${id}/observations`, boss.session, body, version) };
  },
  'POST /v1/hr/internal-trainings/{id}/report/export': async (s) => {
    const { boss } = await sharedStaff(s);
    const { id } = await publishedTraining(s, boss);
    return { test: s.post(`${TRAININGS}/${id}/report/export`, boss.session) };
  },
  'POST /v1/hr/me/internal-trainings/{id}/attempts': async (s) => {
    const { boss, worker } = await sharedStaff(s);
    const { id, materialId } = await publishedTraining(s, boss);
    const open = `${MINE}/${id}/materials/${materialId}/actions/open`;
    await s.post(open, worker.session).expect(200);
    return { test: s.post(`${MINE}/${id}/attempts`, worker.session) };
  },
  'PATCH /v1/hr/me/internal-trainings/{id}/attempts/{attemptId}': async (s) => {
    const { boss, worker } = await sharedStaff(s);
    const training = await publishedQuiz(s, boss);
    const attempt = await startAttempt(s, worker, training);
    const path = `${MINE}/${training.id}/attempts/${attempt.id}`;
    return { test: s.patch(path, worker.session, answersFor(attempt)) };
  },
  'POST /v1/hr/me/internal-trainings/{id}/attempts/{attemptId}/actions/submit': async (s) => {
    const { boss, worker } = await sharedStaff(s);
    const training = await publishedQuiz(s, boss);
    const attempt = await startAttempt(s, worker, training);
    return { test: submitCall(s, worker, training, attempt.id, answersFor(attempt)) };
  },
};
