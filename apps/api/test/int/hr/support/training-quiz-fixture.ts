import {
  ownTrainingQuizSchema,
  trainingAttemptSchema,
  type OwnTrainingQuiz,
  type SaveTrainingQuestion,
  type ShownQuestion,
  type TrainingAttempt,
} from '@arza/contracts';
import type request from 'supertest';

import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import {
  addLink,
  draftBy,
  MINE,
  openMaterial,
  TRAININGS,
  type PublishedTraining,
} from './internal-training-fixture.js';
import { act, idOf } from './wellbeing-fixture.js';

// Cuestionarios de prueba cargados por la API (B53, paso 7). Datos ficticios.

const base = { points: 1, explanation: null } as const;

/** Una de cada clase: nueve puntos. */
export const SIX_KINDS: readonly SaveTrainingQuestion[] = [
  {
    ...base,
    kind: 'single',
    prompt: '¿Con qué se apaga?',
    points: 2,
    explanation: 'Explicación reservada',
    options: ['Agua', 'Extintor', 'Papel'],
    correct: 1,
  },
  {
    ...base,
    kind: 'multiple',
    prompt: '¿Cuáles son colores?',
    options: ['Rojo', 'Mesa', 'Verde'],
    correct: [0, 2],
  },
  { ...base, kind: 'true_false', prompt: 'El agua moja', correct: true },
  {
    ...base,
    kind: 'complete',
    prompt: 'La salida es por la ___',
    options: ['puerta', 'ventana'],
    correct: 0,
  },
  {
    ...base,
    kind: 'match',
    prompt: 'Relacione la señal',
    points: 3,
    pairs: [
      { item: 'Rojo', match: 'Pare' },
      { item: 'Verde', match: 'Siga' },
    ],
  },
  {
    ...base,
    kind: 'order',
    prompt: 'Ordene la evacuación',
    steps: ['Escuchar la alarma', 'Salir', 'Llegar al punto'],
  },
];

/** Textos correctos de cada pregunta, como los sabría quien estudió. */
const RIGHT: Readonly<Record<string, readonly string[]>> = {
  single: ['Extintor'],
  multiple: ['Rojo', 'Verde'],
  true_false: ['Verdadero'],
  complete: ['puerta'],
};
const PAIRS: Readonly<Record<string, string>> = {
  Rojo: 'Pare',
  Verde: 'Siga',
  'Escuchar la alarma': '1.º',
  Salir: '2.º',
  'Llegar al punto': '3.º',
};

const keyOf = ({ options }: ShownQuestion, text: string | undefined): string | null =>
  options.find((option) => option.text === text)?.id ?? null;

export interface AnswerBody {
  readonly question_id: string;
  readonly selected: readonly (string | null)[];
}

/** Las respuestas correctas de un intento, menos las clases que se pidan dejar mal. */
export function answersFor(
  { questions }: TrainingAttempt,
  wrong: readonly string[] = [],
): { readonly answers: AnswerBody[] } {
  return {
    answers: questions.map((question) => {
      const texts = question.items.map((item) => PAIRS[item]);
      const right = question.items.length > 0 ? texts : (RIGHT[question.kind] ?? []);
      const selected = right.map((text) => keyOf(question, text));
      const bad = question.items.length > 0 ? selected.map(() => selected[0] ?? null) : [];
      return { question_id: question.id, selected: wrong.includes(question.kind) ? bad : selected };
    }),
  };
}

export function addQuestion(
  s: AccessScenario,
  person: Person,
  id: string,
  version: number,
  content: object,
): request.Test {
  return act(s, person, `${TRAININGS}/${id}/questions`, version, { content });
}

/** Publicada con material y una pregunta de cada clase, todo por la API. */
export async function publishedQuiz(
  s: AccessScenario,
  person: Person,
  body?: object,
): Promise<PublishedTraining> {
  const id = await draftBy(s, person, body);
  const materialId = await idOf(addLink(s, person, id, 1));
  let version = 2;
  for (const question of SIX_KINDS) {
    await addQuestion(s, person, id, version, question).expect(201);
    version += 1;
  }
  await act(s, person, `${TRAININGS}/${id}/actions/publish`, version).expect(204);
  return { id, version: version + 1, materialId };
}

const pathOf = (training: PublishedTraining) => `${MINE}/${training.id}`;

export function startCall(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
): request.Test {
  return s.post(`${pathOf(training)}/attempts`, person.session);
}

/** Abre el material y empieza un intento. */
export async function startAttempt(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
): Promise<TrainingAttempt> {
  await openMaterial(s, person, training).expect(200);
  const response = await startCall(s, person, training).expect(200);
  return trainingAttemptSchema.parse(response.body);
}

export function submitCall(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
  attemptId: string,
  body: object = {},
): request.Test {
  const path = `${pathOf(training)}/attempts/${attemptId}/actions/submit`;
  return s.post(path, person.session, body);
}

/** Responde un intento completo, con las clases que se pidan mal. */
export async function answerQuiz(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
  wrong: readonly string[] = [],
): Promise<TrainingAttempt> {
  const attempt = await startAttempt(s, person, training);
  const body = answersFor(attempt, wrong);
  const response = await submitCall(s, person, training, attempt.id, body).expect(200);
  return trainingAttemptSchema.parse(response.body);
}

export async function attemptSeen(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
  attemptId: string,
): Promise<TrainingAttempt> {
  const path = `${pathOf(training)}/attempts/${attemptId}`;
  return trainingAttemptSchema.parse((await s.get(path, person.session).expect(200)).body);
}

export async function quizOf(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
): Promise<OwnTrainingQuiz> {
  const response = await s.get(`${pathOf(training)}/quiz`, person.session).expect(200);
  return ownTrainingQuizSchema.parse(response.body);
}
