import { z } from 'zod';

import { disciplinaryDecisionSchema, hearingModeSchema } from './discipline.js';

// Lo que se envía en cada paso del proceso disciplinario (B51, E6.1). La API vuelve a validar cada
// regla de fondo: el término de defensa, las faltas del reglamento y la sanción permitida.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Un archivo ya revisado por el antivirus; la lista no repite archivos. */
const fileListSchema = (max: number) =>
  z
    .array(z.uuid('Espere a que el antivirus termine de revisar cada prueba.'))
    .max(max, `Adjunte máximo ${String(max)} pruebas.`)
    .refine((list) => new Set(list).size === list.length, 'No repita pruebas.');

export const openDisciplinarySchema = z.strictObject({
  employee_id: idSchema,
  facts: textSchema(20, 8000).describe('Hechos, conductas u omisiones: qué, cuándo y dónde'),
});

/** Comunicación formal de apertura y citación a descargos (decisión 46). */
export const citeDisciplinarySchema = z.strictObject({
  hearing_on: dateSchema.describe('Fecha de la diligencia de descargos'),
  hearing_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/u, 'Escriba la hora como 09:30.')
    .describe('Hora de la diligencia, de 00:00 a 23:59'),
  hearing_place: textSchema(5, 200).describe('Lugar o enlace de la diligencia'),
  fault_ids: z
    .array(idSchema)
    .min(1, 'Indique al menos una falta del reglamento.')
    .max(10)
    .refine((list) => new Set(list).size === list.length, 'No repita faltas.'),
  evidence_file_ids: fileListSchema(20).default([]).describe('Pruebas nuevas que se trasladan'),
});

/** Notificación entregada impresa, con el recibido firmado (decisión 47). */
export const notifyDisciplinarySchema = z.strictObject({
  notified_on: dateSchema.describe('Fecha en que el colaborador recibió la citación'),
  receipt_file_id: idSchema.describe('Recibido firmado por el colaborador'),
});

/** Descargos del colaborador desde «Mi espacio», hasta el día de la diligencia (decisión 49). */
export const submitDisciplinaryDefenseSchema = z.strictObject({
  defense: textSchema(20, 8000).describe('Su versión de los hechos y sus argumentos'),
  evidence_file_ids: fileListSchema(10).default([]).describe('Pruebas que aporta'),
});

/** La diligencia: descargos verbales con acta, escritos o inasistencia (decisiones 49 y 50). */
export const recordHearingSchema = z
  .strictObject({
    mode: hearingModeSchema,
    statement: textSchema(10, 8000).nullable().default(null),
    hearing_record_file_id: idSchema.nullable().default(null),
    union_representatives: textSchema(3, 300).nullable().default(null),
    adjustments: textSchema(3, 1000).nullable().default(null),
    evidence_file_ids: fileListSchema(10)
      .default([])
      .describe('Pruebas que aportó en la diligencia'),
  })
  .superRefine((input, context) => {
    const needsRecord = input.mode !== 'written';
    if (needsRecord && input.hearing_record_file_id === null) {
      context.addIssue({
        code: 'custom',
        path: ['hearing_record_file_id'],
        message:
          input.mode === 'verbal'
            ? 'Adjunte el acta de descargos firmada.'
            : 'Adjunte la constancia de inasistencia firmada.',
      });
    }
    if ((input.mode === 'verbal') !== (input.statement !== null)) {
      context.addIssue({
        code: 'custom',
        path: ['statement'],
        message: 'Resuma los descargos solo cuando fueron verbales.',
      });
    }
  });

/** Decisión motivada (decisiones 51 y 52). */
export const decideDisciplinarySchema = z
  .strictObject({
    decision: disciplinaryDecisionSchema,
    proven_fault_ids: z.array(idSchema).max(10).default([]),
    suspension_days: z
      .number()
      .int('Escriba días enteros.')
      .min(1, 'La suspensión es de al menos un día.')
      .max(60, 'La suspensión es de máximo dos meses.')
      .nullable()
      .default(null),
    suspension_starts_on: dateSchema.nullable().default(null),
    reasoning: textSchema(40, 8000).describe(
      'Pruebas valoradas, análisis de los descargos y proporcionalidad',
    ),
  })
  .superRefine((input, context) => {
    const days = input.suspension_days !== null;
    const start = input.suspension_starts_on !== null;
    const suspension = input.decision === 'suspension';
    if (days !== suspension || start !== suspension) {
      context.addIssue({
        code: 'custom',
        path: ['suspension_days'],
        message: 'Indique los días y la fecha de inicio solo cuando la decisión es suspensión.',
      });
    }
    if ((input.decision === 'archive') !== (input.proven_fault_ids.length === 0)) {
      context.addIssue({
        code: 'custom',
        path: ['proven_fault_ids'],
        message:
          input.decision === 'archive'
            ? 'Al archivar no se da por probada ninguna falta.'
            : 'Indique las faltas que quedaron probadas.',
      });
    }
  });

export type OpenDisciplinary = z.infer<typeof openDisciplinarySchema>;
export type CiteDisciplinary = z.infer<typeof citeDisciplinarySchema>;
export type NotifyDisciplinary = z.infer<typeof notifyDisciplinarySchema>;
export type SubmitDisciplinaryDefense = z.infer<typeof submitDisciplinaryDefenseSchema>;
export type RecordHearing = z.infer<typeof recordHearingSchema>;
export type DecideDisciplinary = z.infer<typeof decideDisciplinarySchema>;
