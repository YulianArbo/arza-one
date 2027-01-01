import { expect, it } from 'vitest';

import { saveTrainingAnswersSchema, saveTrainingQuestionSchema } from './training-quiz.js';

const base = { prompt: 'Pregunta de prueba', points: 1 };
const isValid = (question: object) => saveTrainingQuestionSchema.safeParse(question).success;

it.each([
  { ...base, kind: 'single', options: ['Uno', 'Dos'], correct: 1 },
  { ...base, kind: 'multiple', options: ['Uno', 'Dos', 'Tres'], correct: [0, 2] },
  { ...base, kind: 'true_false', correct: false },
  {
    ...base,
    kind: 'complete',
    prompt: 'El agua ___ a 100 °C',
    options: ['hierve', 'congela'],
    correct: 0,
  },
  {
    ...base,
    kind: 'match',
    pairs: [
      { item: 'Rojo', match: 'Pare' },
      { item: 'Verde', match: 'Siga' },
    ],
  },
  { ...base, kind: 'order', steps: ['Primero', 'Segundo'] },
])('acepta una pregunta de clase $kind', (question) => {
  expect(isValid(question)).toBe(true);
});

it.each([
  ['una sola opción', { ...base, kind: 'single', options: ['Uno'], correct: 0 }],
  ['opciones repetidas', { ...base, kind: 'single', options: ['Uno', ' uno '], correct: 0 }],
  ['correcta fuera de la lista', { ...base, kind: 'single', options: ['Uno', 'Dos'], correct: 2 }],
  ['sin correctas', { ...base, kind: 'multiple', options: ['Uno', 'Dos'], correct: [] }],
  ['correctas repetidas', { ...base, kind: 'multiple', options: ['Uno', 'Dos'], correct: [1, 1] }],
  [
    'once opciones',
    { ...base, kind: 'order', steps: Array.from({ length: 11 }, (_, i) => `P${String(i)}`) },
  ],
  ['completar sin espacio', { ...base, kind: 'complete', options: ['Uno', 'Dos'], correct: 0 }],
  ['cuatro puntos', { ...base, points: 4, kind: 'true_false', correct: true }],
  ['abierta', { ...base, kind: 'open' }],
  [
    'parejas repetidas',
    {
      ...base,
      kind: 'match',
      pairs: [
        { item: 'Rojo', match: 'Pare' },
        { item: 'Verde', match: 'Pare' },
      ],
    },
  ],
])('rechaza %s', (_, question) => {
  expect(isValid(question)).toBe(false);
});

it('no recibe dos respuestas de la misma pregunta', () => {
  const answer = { question_id: '01890000-0000-7000-8000-000000000001', selected: [] };
  expect(saveTrainingAnswersSchema.safeParse({ answers: [answer] }).success).toBe(true);
  expect(saveTrainingAnswersSchema.safeParse({ answers: [answer, answer] }).success).toBe(false);
});
