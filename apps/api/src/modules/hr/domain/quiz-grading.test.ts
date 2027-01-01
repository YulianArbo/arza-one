import type { SaveTrainingQuestion } from '@arza/contracts';
import { expect, it } from 'vitest';

import {
  answeredCount,
  gradeQuiz,
  isCorrect,
  readAnswer,
  reviewOf,
  showQuiz,
  shownQuestions,
  type QuizRandom,
  type ShownOrder,
} from './quiz-grading.js';
import { editableQuestion, storedQuestion, type QuizQuestion } from './quiz-question.js';

const base = { prompt: 'Pregunta', points: 1, explanation: 'Porque sí' };
const INPUTS: readonly SaveTrainingQuestion[] = [
  { ...base, kind: 'single', options: ['A', 'B', 'C'], correct: 1 },
  { ...base, kind: 'multiple', options: ['A', 'B', 'C'], correct: [0, 2] },
  { ...base, kind: 'true_false', correct: false },
  { ...base, kind: 'complete', prompt: 'El ___ va', options: ['uno', 'dos'], correct: 0 },
  {
    ...base,
    kind: 'match',
    pairs: [
      { item: 'Rojo', match: 'Pare' },
      { item: 'Verde', match: 'Siga' },
    ],
  },
  { ...base, kind: 'order', steps: ['Mirar', 'Cruzar', 'Llegar'] },
];

function question(input: SaveTrainingQuestion, id: string = input.kind): QuizQuestion {
  const { kind, prompt, points, explanation } = input;
  return { id, kind, prompt, points, explanation, ...storedQuestion(input) };
}

const QUESTIONS = INPUTS.map((input) => question(input));

/** Siempre el primero: el orden cambia y el resultado se puede repetir. */
function firstRandom(): QuizRandom {
  let count = 0;
  return { below: () => 0, key: () => `k${String((count += 1))}` };
}

/** Lo que respondería alguien que se las sabe todas, con los identificadores del intento. */
function rightAnswers(order: ShownOrder): Record<string, (string | null)[]> {
  return Object.fromEntries(
    QUESTIONS.map((one) => {
      const shown = order.find(({ question_id }) => question_id === one.id);
      if (shown === undefined) throw new Error('Falta la pregunta');
      const { items } = one.options;
      const answer =
        items.length === 0
          ? [...one.answer]
          : shown.items.map((id) => one.answer[items.findIndex((i) => i.id === id)] ?? null);
      return [one.id, answer];
    }),
  );
}

it.each(INPUTS)('guarda y devuelve igual una pregunta $kind', (input) => {
  expect(editableQuestion(question(input))).toEqual(input);
});

it('mezcla siempre las parejas y los pasos; lo demás, solo si se pide', () => {
  const fixed = showQuiz(QUESTIONS, false, firstRandom());
  const of = (order: ShownOrder, id: string) => order.find((one) => one.question_id === id);
  const ids = (order: ShownOrder, id: string) => of(order, id)?.options.map((o) => o.id);
  expect(fixed.map(({ question_id }) => question_id)).toEqual(QUESTIONS.map(({ id }) => id));
  expect(ids(fixed, 'single')).toEqual(['o1', 'o2', 'o3']);
  expect(ids(fixed, 'match')).toEqual(['o2', 'o1']);
  expect(of(fixed, 'order')?.items).toEqual(['e2', 'e3', 'e1']);
  expect(ids(fixed, 'order')).toEqual(['o1', 'o2', 'o3']);

  const mixed = showQuiz(QUESTIONS, true, firstRandom());
  expect(mixed.map(({ question_id }) => question_id)).not.toEqual(QUESTIONS.map(({ id }) => id));
  expect(ids(mixed, 'single')).toEqual(['o2', 'o3', 'o1']);
  expect(ids(mixed, 'true_false')).toEqual(['o1', 'o2']);
});

it('lo que se muestra no trae la respuesta ni los identificadores guardados', () => {
  const order = showQuiz(QUESTIONS, true, firstRandom());
  const shown = shownQuestions(QUESTIONS, order, rightAnswers(order));
  expect(JSON.stringify(shown)).not.toMatch(/"[oe]\d"|answer|correct|explanation|Porque sí/u);
  expect(shown.find(({ id }) => id === 'match')?.selected).not.toContain(null);
  const empty = shownQuestions(QUESTIONS, order, {});
  expect(empty.find(({ id }) => id === 'order')?.selected).toEqual([null, null, null]);
  expect(empty.find(({ id }) => id === 'single')?.selected).toEqual([]);
  expect(shownQuestions([], order, {})).toEqual([]);
});

it.each(QUESTIONS)('califica bien y mal una pregunta $kind', (one) => {
  const order = showQuiz(QUESTIONS, true, firstRandom());
  const shown = order.find(({ question_id }) => question_id === one.id);
  if (shown === undefined) throw new Error('Falta la pregunta');
  const right = rightAnswers(order)[one.id] ?? [];
  expect(isCorrect(one, shown, right)).toBe(true);
  expect(isCorrect(one, shown, [])).toBe(false);
  const wrong = right.length > 1 ? [...right.slice(0, -1), null] : ['o9'];
  expect(isCorrect(one, shown, wrong)).toBe(false);
});

it('marcar todas en una múltiple no vale', () => {
  const [shown] = showQuiz(QUESTIONS.slice(1, 2), false, firstRandom());
  const [, multiple] = QUESTIONS;
  if (shown === undefined || multiple === undefined) throw new Error('Falta la pregunta');
  expect(isCorrect(multiple, shown, ['o1', 'o2', 'o3'])).toBe(false);
  expect(isCorrect(multiple, shown, ['o3', 'o1'])).toBe(true);
});

it('la nota son los puntos ganados sobre los posibles, en entero', () => {
  const questions = [1, 2, 3].map((points, index) =>
    question({ ...base, points, kind: 'true_false', correct: true }, `q${String(index)}`),
  );
  const order = showQuiz(questions, false, firstRandom());
  const grade = (answers: Record<string, string[]>) => gradeQuiz(questions, { order, answers });
  expect(grade({})).toEqual({ earned: 0, total: 6, score: 0 });
  expect(grade({ q0: ['o1'], q2: ['o1'] })).toEqual({ earned: 4, total: 6, score: 67 });
  expect(grade({ q0: ['o1'], q1: ['o1'], q2: ['o1'] }).score).toBe(100);
  expect(gradeQuiz([], { order: [], answers: {} }).score).toBe(0);
  expect(answeredCount({ q0: ['o1'], q1: [], q2: [null] })).toBe(1);
});

it('solo acepta opciones de ese intento y en la cantidad debida', () => {
  const [single, multiple, , , match] = QUESTIONS;
  const order = showQuiz(QUESTIONS, false, firstRandom());
  const [one, many, , , pairs] = order;
  const keys = (shown: ShownOrder[number] | undefined) => shown?.options.map((o) => o.key) ?? [];
  expect(readAnswer(single, one, keys(one).slice(1, 2))).toEqual(['o2']);
  expect(readAnswer(single, one, [null])).toEqual([]);
  expect(readAnswer(single, one, keys(one).slice(0, 2))).toBeNull();
  expect(readAnswer(single, one, ['o2'])).toBeNull();
  expect(readAnswer(multiple, many, keys(many))).toEqual(['o1', 'o2', 'o3']);
  expect(readAnswer(multiple, many, [keys(many)[0] ?? '', keys(many)[0] ?? ''])).toBeNull();
  expect(readAnswer(match, pairs, [null, keys(pairs)[0] ?? ''])).toEqual([null, 'o2']);
  expect(readAnswer(match, pairs, keys(pairs).slice(0, 1))).toBeNull();
  expect(readAnswer(undefined, one, [])).toBeNull();
});

it('las correctas y la explicación solo salen cuando ya se pueden mostrar', () => {
  const order = showQuiz(QUESTIONS, false, firstRandom());
  const attempt = { order, answers: { ...rightAnswers(order), single: ['o1'] } };
  const hidden = reviewOf(QUESTIONS, attempt, false);
  expect(hidden.every((one) => one.correct === null && one.is_correct === null)).toBe(true);
  expect(hidden.every((one) => one.explanation === null)).toBe(true);
  expect(hidden[0]?.answer).toEqual(['A']);
  const [single, , , , match] = reviewOf(QUESTIONS, attempt, true);
  expect(single).toMatchObject({ is_correct: false, correct: ['B'], explanation: 'Porque sí' });
  expect(match).toMatchObject({ is_correct: true, correct: ['Rojo → Pare', 'Verde → Siga'] });
  expect(reviewOf([], attempt, true)).toEqual([]);
});
