import {
  downloadLinkResponseSchema,
  reportDownloadsResponseSchema,
  trainingReportResponseSchema,
  type TrainingReportResponse,
} from '@arza/contracts';
import { beforeAll, expect, it, vi } from 'vitest';

import { runTrainingWork } from '../../../src/modules/hr/index.js';
import { samplePdf, storage } from '../doc/support/file-scenario.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { excelOf } from '../support/excel-steps.js';
import { tenantWorkerDatabase } from '../support/integration-database.js';
import {
  draftBy,
  publishedTraining,
  sessionBody,
  trainingBody,
  TRAININGS,
  type PublishedTraining,
} from './support/internal-training-fixture.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';
import { answerQuiz, publishedQuiz } from './support/training-quiz-fixture.js';
import { act } from './support/wellbeing-fixture.js';

// Informe de una capacitación interna (B53, paso 7): las mismas cifras en pantalla, Excel y PDF;
// provisional mientras está abierta y definitivo al cerrarla.

const s = new AccessScenario('informe de capacitaciones');
const other = new AccessScenario('informe de otra empresa');
const HISTORY = '/v1/reports/internal_training/downloads';
let staff: Staff;

beforeAll(async () => {
  staff = await staffFixture(s, 'informe');
});

async function reportBy(person: Person, id: string): Promise<TrainingReportResponse> {
  const response = await s.get(`${TRAININGS}/${id}/report`, person.session).expect(200);
  return trainingReportResponseSchema.parse(response.body);
}

const work = (convertHtml: (html: { readonly index: string }) => Promise<Buffer>) =>
  runTrainingWork({
    database: tenantWorkerDatabase(s.tenant.id),
    clock: s.clock,
    storage: storage(),
    convertHtml,
  });

/** Una primero mal (67) y luego bien, la otra mal: cuenta la mejor nota y el último intento. */
async function answered(): Promise<PublishedTraining> {
  const training = await publishedQuiz(s, staff.boss);
  await answerQuiz(s, staff.worker, training, ['match']);
  await answerQuiz(s, staff.worker, training);
  await answerQuiz(s, staff.peer, training, ['match', 'single']);
  return training;
}

const OBSERVATIONS = { observations: 'Se repasó la señal <roja>.' };

const observe = (person: Person, { id, version }: PublishedTraining) =>
  s.patch(`${TRAININGS}/${id}/observations`, person.session, OBSERVATIONS, version);

const close = ({ id, version }: PublishedTraining) =>
  act(s, staff.boss, `${TRAININGS}/${id}/actions/close`, version);

it('sin respuestas no hay porcentajes; con ellas, las cifras salen de ahí', async () => {
  const empty = await reportBy(staff.boss, (await publishedQuiz(s, staff.boss)).id);
  expect(empty).toMatchObject({
    status: 'provisional',
    pdf: 'none',
    format: { title: 'Informe de capacitación', code: null, version: null },
    results: { invited: 2, covered: 0, coverage: 0, adherence: null, meets_goal: null },
  });
  expect(empty.questions.every((one) => one.percentage === null)).toBe(true);

  const report = await reportBy(staff.hr, (await answered()).id);
  expect(report.results).toMatchObject({
    invited: 2,
    covered: 2,
    coverage: 100,
    answered: 2,
    approved: 1,
    adherence: 72,
    goal: 80,
    meets_goal: false,
  });
  expect(report.questions.map((one) => one.percentage)).toEqual([50, 100, 100, 100, 50, 100]);
  const worker = report.people.find((one) => one.employee_id === staff.workerEmployeeId);
  expect(worker).toMatchObject({ attempts: 2, score: 100, status: 'approved', attended: null });
  expect(report.supports).toMatchObject({ submitted_attempts: 3, has_evidence: false });
});

it('al cerrarla queda definitivo con las mismas cifras y no cambia más', async () => {
  const training = await answered();
  await observe(staff.hr, training).expect(404);
  await observe(staff.boss, training).expect(204);
  const before = await reportBy(staff.boss, training.id);
  await close({ ...training, version: training.version + 1 }).expect(204);
  const final = await reportBy(staff.boss, training.id);
  expect(final).toMatchObject({
    status: 'final',
    pdf: 'pending',
    results: before.results,
    questions: before.questions,
    // Lo que estaba en curso queda sin completar; lo demás no cambia.
    people: before.people.map((one) => ({
      ...one,
      status: one.status === 'approved' ? 'approved' : 'not_completed',
    })),
    ...OBSERVATIONS,
  });
  expect(final.closed_by).not.toBeNull();
  await observe(staff.boss, { ...training, version: training.version + 2 }).expect(409);
  await work(async () => Promise.resolve(samplePdf()));
});

it('el Excel y el PDF dicen lo mismo que la pantalla', async () => {
  const training = await answered();
  const path = `${TRAININGS}/${training.id}/report`;
  await observe(staff.boss, training).expect(204);
  await s.post(`${path}/download-link`, staff.boss.session).expect(409);
  await close({ ...training, version: training.version + 1 }).expect(204);
  await s.post(`${path}/download-link`, staff.boss.session).expect(409);
  const final = await reportBy(staff.boss, training.id);
  const excel = await excelOf(s.post(`${path}/export`, staff.boss.session));
  const conversions = vi.fn(async ({ index }: { readonly index: string }) =>
    Promise.resolve(samplePdf(index.slice(0, 20))),
  );
  expect((await work(conversions)).reports).toBe(1);
  const html = conversions.mock.calls[0]?.[0].index ?? '';
  for (const text of [
    final.results.conclusion,
    '72 % (meta: 80 %)',
    '100 % (2 de 2)',
    '50 % (1 de 2)',
    'Definitivo',
    ...final.people.map(({ name }) => name),
  ]) {
    expect(excel.text, text).toContain(text);
    expect(html, text).toContain(text);
  }
  expect(html).toContain('la señal &lt;roja&gt;');

  expect((await work(conversions)).reports).toBe(0);
  const link = await s.post(`${path}/download-link`, staff.hr.session).expect(200);
  expect(downloadLinkResponseSchema.parse(link.body).url).toContain('http');
  expect(await reportBy(staff.hr, training.id)).toEqual({ ...final, pdf: 'ready' });
});

it('si el PDF falla queda pendiente para la próxima pasada', async () => {
  const training = await publishedTraining(s, staff.boss);
  await act(s, staff.boss, `${TRAININGS}/${training.id}/actions/close`, 3).expect(204);
  const offline = () => Promise.reject(new Error('Conversión no disponible'));
  await expect(work(offline)).rejects.toThrow('Conversión no disponible');
  expect((await reportBy(staff.boss, training.id)).pdf).toBe('pending');
  expect((await work(async () => Promise.resolve(samplePdf()))).reports).toBe(1);
  expect((await reportBy(staff.boss, training.id)).pdf).toBe('ready');
});

it('en una sesión la cobertura es la asistencia', async () => {
  const training = await publishedTraining(s, staff.boss, sessionBody(s));
  const body = {
    evidence_file_id: await availableFile(s, staff.boss),
    attendance: [
      { employee_id: staff.workerEmployeeId, attended: true },
      { employee_id: staff.peerEmployeeId, attended: false },
    ],
  };
  const path = `${TRAININGS}/${training.id}`;
  await act(s, staff.boss, `${path}/actions/attendance`, 3, body).expect(204);
  const report = await reportBy(staff.boss, training.id);
  expect(report.results).toMatchObject({ invited: 2, covered: 1, coverage: 50, answered: 0 });
  expect(report.supports.has_evidence).toBe(true);
  const { text } = await excelOf(s.post(`${path}/report/export`, staff.boss.session));
  expect(text).toContain('Adjunta en ARZA ONE');
  expect(text).toContain('Sin respuestas');
});

it('lo ven quien la cargó y Talento humano; cada quien ve sus descargas', async () => {
  const company = trainingBody(s, { audience: 'company' });
  const general = await publishedTraining(s, staff.hr, company);
  const own = await publishedTraining(s, staff.boss);
  const exportOf = (person: Person, id: string) =>
    s.post(`${TRAININGS}/${id}/report/export`, person.session);
  await excelOf(exportOf(staff.hr, general.id));
  await excelOf(exportOf(staff.boss, own.id));
  await exportOf(staff.boss, general.id).expect(404);
  for (const person of [staff.worker, staff.peer]) {
    await exportOf(person, own.id).expect(404);
    await s.get(`${TRAININGS}/${own.id}/report`, person.session).expect(404);
  }
  const downloads = async (person: Person): Promise<string> => {
    const response = await s.get(HISTORY, person.session).expect(200);
    const { data } = reportDownloadsResponseSchema.parse(response.body);
    return data.map(({ filters }) => filters).join('\n');
  };
  const { code: generalCode } = (await reportBy(staff.hr, general.id)).training;
  const { code: ownCode } = (await reportBy(staff.boss, own.id)).training;
  expect(await downloads(staff.hr)).toContain(generalCode);
  expect(await downloads(staff.hr)).toContain(ownCode);
  expect(await downloads(staff.boss)).toContain(ownCode);
  expect(await downloads(staff.boss)).not.toContain(generalCode);
  expect(await downloads(staff.worker)).toBe('');

  const draft = await draftBy(s, staff.boss);
  await s.get(`${TRAININGS}/${draft}/report`, staff.boss.session).expect(409);
  const outsider = await s.person('sin-permiso', ['COMERCIAL']);
  await s.get(`${TRAININGS}/${own.id}/report`, outsider.session).expect(403);
  const { boss } = await staffFixture(other, 'informe-ajeno');
  await other.get(`${TRAININGS}/${own.id}/report`, boss.session).expect(404);
  await other.post(`${TRAININGS}/${own.id}/report/export`, boss.session).expect(404);
});
