import type { AnswerReview, ShownQuestion } from '@arza/contracts';
import { z } from 'zod';

import type { QuizQuestion, StoredOption } from './quiz-question.js';

// Cómo se presenta y se califica un cuestionario (B53). Cada intento guarda el orden en que se
// mostró y un identificador al azar por opción: lo que viaja al navegador no dice la respuesta.

const shownItemSchema = z.object({ key: z.string(), id: z.string() });
export const shownOrderSchema = z.array(
  z.object({
    question_id: z.string(),
    items: z.array(z.string()),
    options: z.array(shownItemSchema),
  }),
);
/** Opciones que escogió en cada pregunta, con su identificador guardado. */
export const storedAnswersSchema = z.record(z.string(), z.array(z.string().nullable()));

export type ShownOrder = z.infer<typeof shownOrderSchema>;
export type StoredAnswers = z.infer<typeof storedAnswersSchema>;
type Selected = readonly (string | null)[];

/** El azar y los identificadores entran por aquí para poder probar el orden. */
export interface QuizRandom {
  /** Entero de 0 a `limit`, sin incluirlo. */
  readonly below: (limit: number) => number;
  readonly key: () => string;
}

/** Fisher-Yates: todos los órdenes salen con la misma probabilidad. */
function shuffled<T>(list: readonly T[], random: QuizRandom): T[] {
  const result = [...list];
  for (let last = result.length - 1; last > 0; last -= 1) {
    const other = random.below(last + 1);
    [result[last], result[other]] = [result[other] as T, result[last] as T];
  }
  return result;
}

/**
 * El orden de un intento. Las parejas y los pasos salen siempre mezclados, porque su orden guardado
 * es la respuesta; lo demás, solo si quien la cargó lo pidió.
 */
export function showQuiz(
  questions: readonly QuizQuestion[],
  shuffle: boolean,
  random: QuizRandom,
): ShownOrder {
  const mixed = <T>(list: readonly T[], isMixed: boolean) =>
    isMixed ? shuffled(list, random) : [...list];
  return mixed(questions, shuffle).map(({ id, kind, options }) => {
    const isFixed = kind === 'true_false' || kind === 'order';
    return {
      question_id: id,
      items: mixed(options.items, kind === 'order' || shuffle).map((item) => item.id),
      options: mixed(options.options, !isFixed && (kind === 'match' || shuffle)).map((option) => ({
        key: random.key(),
        id: option.id,
      })),
    };
  });
}

function textOf(list: readonly StoredOption[], id: string | null | undefined): string {
  return list.find((one) => one.id === id)?.text ?? 'Sin responder';
}

/** Las preguntas del intento, con lo que lleva respondido y sin nada de las correctas. */
export function shownQuestions(
  questions: readonly QuizQuestion[],
  order: ShownOrder,
  answers: StoredAnswers,
): ShownQuestion[] {
  const byId = new Map(questions.map((question) => [question.id, question]));
  return order.flatMap((shown) => {
    const question = byId.get(shown.question_id);
    if (question === undefined) return [];
    const { id, kind, prompt, points, options } = question;
    const saved = answers[id] ?? [];
    const inOrder = options.items.length === 0 ? saved : shown.items.map((_, i) => saved[i]);
    return [
      {
        id,
        kind,
        prompt,
        points,
        items: shown.items.map((item) => textOf(options.items, item)),
        options: shown.options.map((option) => ({
          id: option.key,
          text: textOf(options.options, option.id),
        })),
        selected: inOrder.map((one) => shown.options.find((o) => o.id === one)?.key ?? null),
      },
    ];
  });
}

/**
 * Traduce lo que mandó el navegador a las opciones guardadas. Devuelve null si alguna opción no es
 * de ese intento o si marcó más de las que la pregunta permite.
 */
export function readAnswer(
  question: QuizQuestion | undefined,
  shown: ShownOrder[number] | undefined,
  selected: Selected,
): (string | null)[] | null {
  if (question === undefined || shown === undefined) return null;
  const chosen = selected.map((key) =>
    key === null ? null : shown.options.find((option) => option.key === key)?.id,
  );
  if (chosen.some((id) => id === undefined)) return null;
  const ids = chosen.map((id) => id ?? null);
  if (shown.items.length > 0) return ids.length === shown.items.length ? ids : null;
  const marked = ids.filter((id) => id !== null);
  if (new Set(marked).size !== marked.length) return null;
  return question.kind !== 'multiple' && marked.length > 1 ? null : marked;
}

/** Una pregunta vale completa o no vale. */
export function isCorrect(
  question: QuizQuestion,
  shown: ShownOrder[number],
  selected: Selected,
): boolean {
  if (question.options.items.length === 0) {
    return (
      selected.length === question.answer.length &&
      question.answer.every((id) => selected.includes(id))
    );
  }
  return shown.items.every((item, index) => {
    const position = question.options.items.findIndex(({ id }) => id === item);
    return selected[index] === question.answer[position];
  });
}

export interface Attempted {
  readonly order: ShownOrder;
  readonly answers: StoredAnswers;
}

/** Las preguntas que acertó, por su identificador. */
export function correctIds(
  questions: readonly QuizQuestion[],
  { order, answers }: Attempted,
): ReadonlySet<string> {
  const shown = new Map(order.map((one) => [one.question_id, one]));
  return new Set(
    questions
      .filter((question) => {
        const one = shown.get(question.id);
        return one !== undefined && isCorrect(question, one, answers[question.id] ?? []);
      })
      .map(({ id }) => id),
  );
}

export function totalPoints(questions: readonly QuizQuestion[]): number {
  return questions.reduce((sum, { points }) => sum + points, 0);
}

/** Nota = puntos ganados ÷ puntos posibles, redondeada a entero. */
export function gradeQuiz(
  questions: readonly QuizQuestion[],
  attempt: Attempted,
): { readonly earned: number; readonly total: number; readonly score: number } {
  const right = correctIds(questions, attempt);
  const total = totalPoints(questions);
  const earned = totalPoints(questions.filter(({ id }) => right.has(id)));
  return { earned, total, score: total === 0 ? 0 : Math.round((earned * 100) / total) };
}

/** Preguntas con alguna respuesta. */
export function answeredCount(answers: StoredAnswers): number {
  return Object.values(answers).filter((one) => one.some((id) => id !== null)).length;
}

function written(question: QuizQuestion, items: readonly string[], selected: Selected): string[] {
  const { options } = question;
  if (options.items.length === 0) return selected.map((id) => textOf(options.options, id));
  return items.map(
    (item, index) => `${textOf(options.items, item)} → ${textOf(options.options, selected[index])}`,
  );
}

/** Lo que respondió en cada pregunta; con las correctas solo cuando ya se pueden mostrar. */
export function reviewOf(
  questions: readonly QuizQuestion[],
  attempt: Attempted,
  isRevealed: boolean,
): AnswerReview[] {
  const right = correctIds(questions, attempt);
  const byId = new Map(questions.map((question) => [question.id, question]));
  return attempt.order.flatMap((shown) => {
    const question = byId.get(shown.question_id);
    if (question === undefined) return [];
    const { id, prompt, points, explanation, options, answer } = question;
    return [
      {
        question_id: id,
        prompt,
        points,
        answer: written(question, shown.items, attempt.answers[id] ?? []),
        is_correct: isRevealed ? right.has(id) : null,
        correct: isRevealed
          ? written(
              question,
              options.items.map((item) => item.id),
              answer,
            )
          : null,
        explanation: isRevealed ? explanation : null,
      },
    ];
  });
}
