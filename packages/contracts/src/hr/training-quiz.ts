import { z } from 'zod';

import { quizRulesSchema } from './training-rules.js';

// Cuestionario de una capacitación interna (B53, paso 7). Lo califica siempre el servidor. Las
// respuestas correctas van en esquemas aparte: los que recibe quien responde no las tienen.

const idSchema = z.uuid();
const countSchema = z.number().int().nonnegative();
const dateTimeSchema = z.iso.datetime();

export const TRAINING_QUESTION_KINDS = {
  single: 'Selección única',
  multiple: 'Selección múltiple',
  true_false: 'Verdadero o falso',
  complete: 'Completar con una lista',
  match: 'Relacionar',
  order: 'Ordenar',
} as const;
export const trainingQuestionKindSchema = z.enum([
  'single',
  'multiple',
  'true_false',
  'complete',
  'match',
  'order',
]);

/** Marca del espacio que se completa. */
export const QUESTION_BLANK = '___';

const optionTextSchema = z
  .string()
  .trim()
  .min(1, 'Escriba la opción.')
  .max(300, 'Son máximo 300 caracteres.');

/** Sin repetidas, aunque cambien las mayúsculas. */
function hasNoRepeats(texts: readonly string[]): boolean {
  return new Set(texts.map((text) => text.toLocaleLowerCase('es'))).size === texts.length;
}

const optionsSchema = z
  .array(optionTextSchema)
  .min(2, 'Son mínimo 2 opciones.')
  .max(10, 'Son máximo 10 opciones.')
  .refine(hasNoRepeats, 'Hay opciones repetidas.');

const LONG_TEXT = 'Son máximo 1000 caracteres.';

const questionFields = {
  prompt: z.string().trim().min(3, 'Escriba la pregunta.').max(1000, LONG_TEXT),
  points: z.number().int().min(1, 'Vale de 1 a 3 puntos.').max(3, 'Vale de 1 a 3 puntos.'),
  explanation: z
    .string()
    .trim()
    .min(3, 'Escriba al menos 3 caracteres.')
    .max(1000, LONG_TEXT)
    .nullable()
    .default(null),
};

const positionSchema = z.number().int().nonnegative().describe('Lugar de la opción, desde 0');

const singleSchema = z.strictObject({
  kind: z.literal('single'),
  ...questionFields,
  options: optionsSchema,
  correct: positionSchema,
});
const completeSchema = z.strictObject({
  kind: z.literal('complete'),
  ...questionFields,
  options: optionsSchema,
  correct: positionSchema,
});
const multipleSchema = z.strictObject({
  kind: z.literal('multiple'),
  ...questionFields,
  options: optionsSchema,
  correct: z.array(positionSchema).min(1, 'Marque al menos una correcta.').max(10),
});
const trueFalseSchema = z.strictObject({
  kind: z.literal('true_false'),
  ...questionFields,
  correct: z.boolean(),
});
const matchSchema = z.strictObject({
  kind: z.literal('match'),
  ...questionFields,
  pairs: z
    .array(z.strictObject({ item: optionTextSchema, match: optionTextSchema }))
    .min(2, 'Son mínimo 2 parejas.')
    .max(10, 'Son máximo 10 parejas.')
    .refine(
      (pairs) =>
        hasNoRepeats(pairs.map(({ item }) => item)) &&
        hasNoRepeats(pairs.map(({ match }) => match)),
      'Hay elementos repetidos.',
    ),
});
const orderSchema = z.strictObject({
  kind: z.literal('order'),
  ...questionFields,
  steps: optionsSchema.describe('Los pasos en el orden correcto'),
});

/** Lo que escribe quien carga la capacitación, con la respuesta correcta. */
export const saveTrainingQuestionSchema = z
  .discriminatedUnion('kind', [
    singleSchema,
    multipleSchema,
    trueFalseSchema,
    completeSchema,
    matchSchema,
    orderSchema,
  ])
  .superRefine((input, context) => {
    const add = (path: string, message: string): void => {
      context.addIssue({ code: 'custom', path: [path], message });
    };
    if (input.kind === 'complete' && input.prompt.split(QUESTION_BLANK).length !== 2) {
      add('prompt', 'Marque con ___ el espacio que se completa, una sola vez.');
    }
    if (input.kind === 'true_false' || input.kind === 'match' || input.kind === 'order') return;
    const marked = [input.correct].flat();
    if (new Set(marked).size !== marked.length) add('correct', 'Hay respuestas repetidas.');
    if (marked.some((position) => position >= input.options.length)) {
      add('correct', 'La respuesta correcta debe ser una de las opciones.');
    }
  });

/** Cuerpo para agregar o corregir una pregunta; igual a como se consulta. */
export const trainingQuestionBodySchema = z.strictObject({ content: saveTrainingQuestionSchema });

export const orderTrainingQuestionsSchema = z.strictObject({
  question_ids: z.array(idSchema).min(1).describe('Todas las preguntas, en el orden nuevo'),
});

/** La pregunta para quien la carga y Talento humano, con su respuesta. */
export const trainingQuestionSchema = z.object({
  id: idSchema,
  position: z.number().int().positive(),
  content: saveTrainingQuestionSchema,
});
export const trainingQuestionListResponseSchema = z.object({
  data: z.array(trainingQuestionSchema),
});

// Lo que recibe quien responde ---------------------------------------------------------------------

/** El identificador cambia en cada intento: no dice nada de la respuesta. */
const shownOptionSchema = z.object({ id: idSchema, text: z.string() });

/** Nulo donde todavía no ha respondido. */
const selectedSchema = z
  .array(idSchema.nullable())
  .max(10)
  .describe('Opciones marcadas; al relacionar y ordenar, una por cada elemento y en su orden');

export const shownQuestionSchema = z.object({
  id: idSchema,
  kind: trainingQuestionKindSchema,
  prompt: z.string(),
  points: z.number().int().positive(),
  items: z.array(z.string()).describe('Elementos por relacionar o pasos por ordenar'),
  options: z.array(shownOptionSchema).describe('Opciones, parejas o puestos para escoger'),
  selected: selectedSchema,
});

const answerSchema = z.strictObject({ question_id: idSchema, selected: selectedSchema });

export const saveTrainingAnswersSchema = z.strictObject({
  answers: z
    .array(answerSchema)
    .max(500)
    .default([])
    .refine(
      (answers) => new Set(answers.map((one) => one.question_id)).size === answers.length,
      'Hay preguntas repetidas.',
    ),
});

/** Una respuesta ya enviada. Lo que está en null todavía no se puede mostrar. */
export const answerReviewSchema = z.object({
  question_id: idSchema,
  prompt: z.string(),
  points: z.number().int().positive(),
  answer: z.array(z.string()),
  is_correct: z.boolean().nullable(),
  correct: z.array(z.string()).nullable(),
  explanation: z.string().nullable(),
});

export const attemptResultSchema = z.object({
  score: countSchema.describe('Nota, en porcentaje'),
  earned_points: countSchema,
  total_points: z.number().int().positive(),
  passed: z.boolean(),
  submitted_at: dateTimeSchema,
  review: z.array(answerReviewSchema),
});

/** Un intento: abierto, con sus preguntas; enviado, con su resultado. */
export const trainingAttemptSchema = z.object({
  id: idSchema,
  number: z.number().int().positive(),
  started_at: dateTimeSchema,
  expires_at: dateTimeSchema.nullable().describe('Lo mide el servidor; null sin límite'),
  seconds_left: countSchema
    .nullable()
    .describe('Lo que queda al responder, sin depender de la hora del equipo; null sin límite'),
  answered: countSchema,
  questions: z.array(shownQuestionSchema).describe('Vacío si ya se envió'),
  result: attemptResultSchema.nullable().describe('null mientras esté abierto'),
});

/** Cómo va la persona con el cuestionario. */
export const ownTrainingQuizSchema = z.object({
  questions: countSchema,
  rules: quizRulesSchema.pick({ pass_score: true, max_attempts: true, time_limit_minutes: true }),
  attempts_left: countSchema.nullable().describe('null si no tienen límite'),
  can_start: z.boolean(),
  open_attempt_id: idSchema.nullable(),
  attempts: z.array(
    z.object({
      id: idSchema,
      number: z.number().int().positive(),
      score: countSchema,
      passed: z.boolean(),
      submitted_at: dateTimeSchema,
    }),
  ),
});

// Lo que ve quien la cargó ------------------------------------------------------------------------

export const personAttemptsResponseSchema = z.object({
  data: z.array(
    z.object({
      id: idSchema,
      number: z.number().int().positive(),
      started_at: dateTimeSchema,
      ...attemptResultSchema.shape,
    }),
  ),
});

export const grantTrainingAttemptSchema = z.strictObject({ employee_id: idSchema });

export type TrainingQuestionKind = z.infer<typeof trainingQuestionKindSchema>;
export type SaveTrainingQuestion = z.infer<typeof saveTrainingQuestionSchema>;
export type OrderTrainingQuestions = z.infer<typeof orderTrainingQuestionsSchema>;
export type TrainingQuestion = z.infer<typeof trainingQuestionSchema>;
export type ShownQuestion = z.infer<typeof shownQuestionSchema>;
export type SaveTrainingAnswers = z.infer<typeof saveTrainingAnswersSchema>;
export type AnswerReview = z.infer<typeof answerReviewSchema>;
export type AttemptResult = z.infer<typeof attemptResultSchema>;
export type TrainingAttempt = z.infer<typeof trainingAttemptSchema>;
export type OwnTrainingQuiz = z.infer<typeof ownTrainingQuizSchema>;
export type PersonAttempts = z.infer<typeof personAttemptsResponseSchema>['data'];
