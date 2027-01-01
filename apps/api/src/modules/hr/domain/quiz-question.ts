import type { SaveTrainingQuestion, TrainingQuestionKind } from '@arza/contracts';
import { z } from 'zod';

// Cómo se guarda una pregunta (B53): todas las clases quedan con la misma forma. Al relacionar, cada
// elemento espera una pareja; al ordenar, cada paso espera un puesto. Las demás solo tienen opciones.

const itemSchema = z.object({ id: z.string(), text: z.string() });

export const storedOptionsSchema = z.object({
  items: z.array(itemSchema),
  options: z.array(itemSchema),
});
/** Opciones correctas; con elementos, la de cada uno en su orden. */
export const storedAnswerSchema = z.array(z.string());

export type StoredOption = z.infer<typeof itemSchema>;
export type StoredOptions = z.infer<typeof storedOptionsSchema>;

export interface QuizQuestion {
  readonly id: string;
  readonly kind: TrainingQuestionKind;
  readonly prompt: string;
  readonly points: number;
  readonly explanation: string | null;
  readonly options: StoredOptions;
  readonly answer: readonly string[];
}

const listed = (texts: readonly string[], prefix: string): StoredOption[] =>
  texts.map((text, index) => ({ id: `${prefix}${String(index + 1)}`, text }));

const optionId = (position: number): string => `o${String(position + 1)}`;

/** «1.º», «2.º»… */
const places = (total: number): string[] =>
  Array.from({ length: total }, (_, index) => `${String(index + 1)}.º`);

function matched(items: readonly string[], options: readonly string[]) {
  return {
    options: { items: listed(items, 'e'), options: listed(options, 'o') },
    answer: items.map((_, index) => optionId(index)),
  };
}

/** Lo que escribió quien la carga, como queda guardado. */
export function storedQuestion(input: SaveTrainingQuestion): {
  readonly options: StoredOptions;
  readonly answer: string[];
} {
  switch (input.kind) {
    case 'true_false':
      return {
        options: { items: [], options: listed(['Verdadero', 'Falso'], 'o') },
        answer: [optionId(input.correct ? 0 : 1)],
      };
    case 'match':
      return matched(
        input.pairs.map(({ item }) => item),
        input.pairs.map(({ match }) => match),
      );
    case 'order':
      return matched(input.steps, places(input.steps.length));
    default:
      return {
        options: { items: [], options: listed(input.options, 'o') },
        answer: [input.correct].flat().map(optionId),
      };
  }
}

/** La pregunta guardada, como la escribió quien la carga. */
export function editableQuestion(question: QuizQuestion): SaveTrainingQuestion {
  const { kind, prompt, points, explanation } = question;
  const base = { prompt, points, explanation };
  const { items, options } = question.options;
  const texts = options.map(({ text }) => text);
  const correct = question.answer.map((id) => options.findIndex((option) => option.id === id));
  const first = correct[0] ?? 0;
  switch (kind) {
    case 'true_false':
      return { kind, ...base, correct: first === 0 };
    case 'match':
      return {
        kind,
        ...base,
        pairs: items.map(({ text }, index) => ({ item: text, match: texts[index] ?? '' })),
      };
    case 'order':
      return { kind, ...base, steps: items.map(({ text }) => text) };
    case 'multiple':
      return { kind, ...base, options: texts, correct };
    default:
      return { kind, ...base, options: texts, correct: first };
  }
}
