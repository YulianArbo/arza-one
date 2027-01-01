import { z } from 'zod';

// Reglas del cuestionario de una capacitación interna (B53).

const PERCENT = 'Escriba un número entero de 1 a 100.';
const ATTEMPTS = 'Escriba un número entero de 1 a 20, o déjelo vacío.';
const MINUTES = 'Escriba un número entero de 1 a 480, o déjelo vacío.';
const percentSchema = z.number(PERCENT).int(PERCENT).min(1, PERCENT).max(100, PERCENT);

export const quizRulesSchema = z.strictObject({
  pass_score: percentSchema.describe('Nota para aprobar, en porcentaje'),
  max_attempts: z
    .number()
    .int(ATTEMPTS)
    .min(1, ATTEMPTS)
    .max(20, ATTEMPTS)
    .nullable()
    .describe('null si no tienen límite'),
  time_limit_minutes: z
    .number()
    .int(MINUTES)
    .min(1, MINUTES)
    .max(480, MINUTES)
    .nullable()
    .describe('null sin límite'),
  shuffle: z.boolean().describe('Cambia el orden para cada persona'),
  show_answers: z.boolean().describe('Muestra las correctas cuando corresponda'),
  adherence_goal: percentSchema.describe('Meta del promedio del grupo'),
});

/** Valores iniciales aprobados (D10); cada quien los cambia al cargarla. */
export const DEFAULT_QUIZ_RULES: z.infer<typeof quizRulesSchema> = {
  pass_score: 80,
  max_attempts: 2,
  time_limit_minutes: null,
  shuffle: true,
  show_answers: true,
  adherence_goal: 80,
};
