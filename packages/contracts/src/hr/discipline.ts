import { z } from 'zod';

import { disciplinaryFaultSchema } from './discipline-faults.js';
import { hrRefSchema } from './selection.js';

// Proceso disciplinario con debido proceso (B36, decisión 8; B51, E6.1, decisiones 45 a 53 y 56).
// Sigue el artículo 115 del Código Sustantivo del Trabajo, modificado por el artículo 7 de la Ley
// 2466 de 2025: apertura con los hechos por escrito, traslado de todas las pruebas, un término de
// defensa no menor a cinco días hábiles desde la notificación, descargos escritos o verbales con
// acta, decisión motivada y sanción proporcional prevista en el reglamento. Es información
// restringida: va cifrada, solo la gestiona Talento humano, cada consulta queda registrada y nunca
// sale en exportaciones. El colaborador ve su caso desde la citación, con las pruebas. La decisión
// se puede impugnar dentro de cinco días hábiles y la impugnación la resuelve la Dirección, nunca
// quien decidió (E6.2, decisión 55).

const idSchema = z.uuid();
const dateSchema = z.iso.date();

function enumOf<T extends Record<string, unknown>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);
}

export const DISCIPLINARY_STATUS = {
  opened: 'Abierto',
  cited: 'Citado a descargos',
  heard: 'Descargos rendidos',
  decided: 'Decidido',
} as const;
export type DisciplinaryStatus = keyof typeof DISCIPLINARY_STATUS;
export const disciplinaryStatusSchema = enumOf(DISCIPLINARY_STATUS);

export const DISCIPLINARY_DECISIONS = {
  warning: 'Llamado de atención',
  suspension: 'Suspensión',
  dismissal: 'Terminación con justa causa',
  archive: 'Archivo',
} as const;
export type DisciplinaryDecision = keyof typeof DISCIPLINARY_DECISIONS;
export const disciplinaryDecisionSchema = enumOf(DISCIPLINARY_DECISIONS);

/** La impugnación de la decisión (decisión 55). */
export const APPEAL_STATUS = {
  none: 'Sin impugnar',
  pending: 'Impugnada: la sanción está en espera',
  resolved: 'Impugnación resuelta',
} as const;
export type AppealStatus = keyof typeof APPEAL_STATUS;
export const appealStatusSchema = enumOf(APPEAL_STATUS);

/** Cómo se resolvió la impugnación: nunca agrava la sanción impugnada. */
export const REVIEW_OUTCOMES = {
  confirmed: 'Confirma la decisión',
  modified: 'Cambia la sanción por una más leve',
  revoked: 'Revoca la sanción y archiva el proceso',
} as const;
export type ReviewOutcome = keyof typeof REVIEW_OUTCOMES;
export const reviewOutcomeSchema = enumOf(REVIEW_OUTCOMES);

/** Cómo se defendió el colaborador (decisión 49). */
export const HEARING_MODES = {
  verbal: 'Descargos verbales, con acta',
  written: 'Descargos por escrito',
  absent: 'No se presentó ni envió descargos',
} as const;
export type HearingMode = keyof typeof HEARING_MODES;
export const hearingModeSchema = enumOf(HEARING_MODES);

export const NOTICE_CHANNELS = {
  platform: 'En la plataforma',
  paper: 'Entregada impresa',
} as const;
export type NoticeChannel = keyof typeof NOTICE_CHANNELS;
export const noticeChannelSchema = enumOf(NOTICE_CHANNELS);

/**
 * Documentos del proceso: citación, decisión y respuesta a la impugnación (generados), acta y
 * recibido de la notificación.
 */
export const disciplinaryDocumentSchema = z.enum([
  'citation',
  'hearing_record',
  'decision',
  'notice_receipt',
  'review',
]);
export type DisciplinaryDocument = z.infer<typeof disciplinaryDocumentSchema>;

/** Una prueba del proceso: de la empresa (trasladada al colaborador) o aportada por él. */
export const disciplinaryEvidenceSchema = z.object({
  id: idSchema,
  party: z.enum(['company', 'employee']),
  file_name: z.string(),
  added_on: dateSchema,
});
export type DisciplinaryEvidence = z.infer<typeof disciplinaryEvidenceSchema>;

/** Falta imputada en el proceso; `proven` se fija al decidir. */
export const caseFaultSchema = disciplinaryFaultSchema
  .pick({ id: true, article: true, description: true, severity: true, sanctions: true })
  .extend({ proven: z.boolean() });
export type CaseFault = z.infer<typeof caseFaultSchema>;

/** Lo que cualquiera con acceso al caso puede ver de él. */
export const disciplinarySummarySchema = z.object({
  id: idSchema,
  code: z.string(),
  employee: hrRefSchema,
  status: disciplinaryStatusSchema,
  opened_on: dateSchema,
  hearing_on: dateSchema.nullable(),
  decided_on: dateSchema.nullable(),
  decision: disciplinaryDecisionSchema.nullable(),
  appeal_status: appealStatusSchema,
  version: z.number().int().positive(),
});
export const disciplinaryListResponseSchema = z.object({
  data: z.array(disciplinarySummarySchema),
});

/** Lo que el colaborador y Talento humano ven del caso desde la citación. */
const citedCaseFields = {
  facts: z.string(),
  faults: z.array(caseFaultSchema),
  cited_on: dateSchema.nullable(),
  hearing_time: z.string().nullable(),
  hearing_place: z.string().nullable(),
  notified_on: dateSchema.nullable(),
  notified_via: noticeChannelSchema.nullable(),
  written_defense: z.string().nullable(),
  hearing_mode: hearingModeSchema.nullable(),
  evidence: z.array(disciplinaryEvidenceSchema),
  documents: z.array(disciplinaryDocumentSchema),
  suspension_days: z.number().int().nullable(),
  suspension_starts_on: dateSchema.nullable(),
  reasoning: z.string().nullable(),
  appeal_until: dateSchema.nullable().describe('Último día para impugnar la decisión'),
  appeal: z.string().nullable(),
  appealed_on: dateSchema.nullable(),
  appealed_decision: disciplinaryDecisionSchema.nullable(),
  appealed_suspension_days: z.number().int().nullable(),
  review_outcome: reviewOutcomeSchema.nullable(),
  reviewed_on: dateSchema.nullable(),
  review_reasoning: z.string().nullable(),
};

/** El caso completo para Talento humano. Cada consulta queda en la auditoría. */
export const disciplinaryCaseSchema = disciplinarySummarySchema.extend({
  ...citedCaseFields,
  statement: z.string().nullable().describe('Resumen de los descargos verbales'),
  union_representatives: z.string().nullable(),
  adjustments: z.string().nullable().describe('Ajustes razonables por discapacidad'),
});

/** Lo que ve el colaborador de su propio caso, desde la citación. */
export const ownDisciplinaryCaseSchema = disciplinarySummarySchema.extend(citedCaseFields);
export const ownDisciplinaryListResponseSchema = z.object({
  data: z.array(ownDisciplinaryCaseSchema),
});

export type DisciplinarySummary = z.infer<typeof disciplinarySummarySchema>;
export type DisciplinaryCase = z.infer<typeof disciplinaryCaseSchema>;
export type OwnDisciplinaryCase = z.infer<typeof ownDisciplinaryCaseSchema>;
