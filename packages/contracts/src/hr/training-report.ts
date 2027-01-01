import { z } from 'zod';

import { trainingCommonFields, trainingProgressSchema } from './internal-trainings.js';

// Informe de una capacitación interna (B53, paso 7). Provisional mientras está publicada; al
// cerrarla quedan guardadas estas mismas cifras y de ahí salen la pantalla, el PDF y el Excel.

const countSchema = z.number().int().nonnegative();
const percentSchema = z.number().int().min(0).max(100);
const dateTimeSchema = z.iso.datetime();

export const TRAINING_REPORT_STATUS = {
  provisional: 'Provisional',
  final: 'Definitivo',
} as const;

export const trainingReportResultsSchema = z.object({
  invited: countSchema.describe('Convocados'),
  covered: countSchema.describe('Asistieron, con fecha; respondieron, a su ritmo'),
  coverage: percentSchema.nullable().describe('null si no hay convocados'),
  answered: countSchema,
  not_answered: countSchema,
  approved: countSchema,
  adherence: percentSchema
    .nullable()
    .describe('Promedio de la mejor nota de quienes respondieron; null si nadie respondió'),
  goal: percentSchema,
  meets_goal: z.boolean().nullable(),
  conclusion: z.string(),
});

export const trainingReportSchema = z.object({
  status: z.enum(['provisional', 'final']),
  generated_at: dateTimeSchema,
  training: z.object({
    ...trainingCommonFields,
    audience_text: z.string().describe('A quién va dirigida, en palabras'),
    counts_for_sst: z.boolean(),
  }),
  results: trainingReportResultsSchema,
  people: z.array(
    z.object({
      employee_id: z.uuid(),
      name: z.string(),
      position: z.string(),
      area: z.string(),
      attended: z.boolean().nullable(),
      last_answer_at: dateTimeSchema.nullable(),
      attempts: countSchema,
      score: percentSchema.nullable(),
      status: trainingProgressSchema,
    }),
  ),
  questions: z.array(
    z.object({
      prompt: z.string(),
      answered: countSchema.describe('Personas, con su último intento'),
      correct: countSchema,
      percentage: percentSchema.nullable(),
    }),
  ),
  supports: z.object({
    materials: z.array(z.string()),
    has_evidence: z.boolean(),
    submitted_attempts: countSchema,
  }),
  observations: z.string().nullable(),
  prepared_by: z.string().describe('La cuenta con la que ingresó; no es una firma'),
  closed_by: z.string().nullable(),
});

/** Lo que consulta la pantalla: el informe y si su PDF ya está listo. */
export const trainingReportResponseSchema = trainingReportSchema.extend({
  format: z.object({
    title: z.string(),
    process: z.string(),
    code: z.string().nullable().describe('null mientras no exista el formato oficial'),
    version: z.string().nullable().describe('La vigente en la Lista Maestra'),
  }),
  pdf: z.enum(['none', 'pending', 'ready']).describe('Solo el definitivo tiene PDF'),
});

export const saveTrainingObservationsSchema = z.strictObject({
  observations: z
    .string()
    .trim()
    .min(3, 'Escriba al menos 3 caracteres.')
    .max(4000, 'Son máximo 4000 caracteres.')
    .nullable()
    .describe('Sin datos de salud ni de clientes'),
});

export type TrainingReport = z.infer<typeof trainingReportSchema>;
export type TrainingReportResults = z.infer<typeof trainingReportResultsSchema>;
export type TrainingReportResponse = z.infer<typeof trainingReportResponseSchema>;
export type SaveTrainingObservations = z.infer<typeof saveTrainingObservationsSchema>;
