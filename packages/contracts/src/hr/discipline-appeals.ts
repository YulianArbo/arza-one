import { z } from 'zod';

import { reviewOutcomeSchema } from './discipline.js';

// Impugnación de la decisión disciplinaria (B51, E6.2, decisión 55). El colaborador la presenta
// desde «Mi espacio» dentro de los cinco días hábiles siguientes a la decisión; mientras se
// resuelve, la sanción no se aplica, salvo el despido, que produce efectos desde su notificación
// (decisión del representante legal del 13/12/2026). La resuelve la Dirección (hr.disciplinary.review), nunca la
// persona que decidió el caso. La respuesta confirma, cambia por una sanción más leve o revoca:
// nunca agrava la sanción impugnada. La API vuelve a revisar cada regla de fondo.

const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Sanciones a las que se puede cambiar la impugnada: solo las más leves. */
export const LIGHTER_SANCTIONS = {
  warning: 'Llamado de atención',
  suspension: 'Suspensión',
} as const;
export const lighterSanctionSchema = z.enum(['warning', 'suspension']);

export const appealDisciplinarySchema = z.strictObject({
  reasons: textSchema(20, 8000).describe('Por qué no está de acuerdo con la decisión'),
  evidence_file_ids: z
    .array(z.uuid('Espere a que el antivirus termine de revisar cada prueba.'))
    .max(10, 'Adjunte máximo 10 pruebas.')
    .refine((list) => new Set(list).size === list.length, 'No repita pruebas.')
    .default([])
    .describe('Pruebas nuevas que aporta'),
});

/** La respuesta a la impugnación, motivada. */
export const resolveAppealSchema = z
  .strictObject({
    outcome: reviewOutcomeSchema,
    decision: lighterSanctionSchema
      .nullable()
      .default(null)
      .describe('La sanción más leve, solo si la cambia'),
    suspension_days: z
      .number()
      .int('Escriba días enteros.')
      .min(1, 'La suspensión es de al menos un día.')
      .max(60, 'La suspensión es de máximo dos meses.')
      .nullable()
      .default(null),
    suspension_starts_on: dateSchema
      .nullable()
      .default(null)
      .describe('Nuevo inicio de la suspensión, si la confirma o la reduce'),
    reasoning: textSchema(40, 8000).describe(
      'Análisis de los argumentos y las pruebas de la impugnación',
    ),
  })
  .superRefine((input, context) => {
    if ((input.outcome === 'modified') !== (input.decision !== null)) {
      context.addIssue({
        code: 'custom',
        path: ['decision'],
        message: 'Indique la sanción más leve solo cuando cambia la decisión.',
      });
    }
    if (input.outcome === 'revoked' && input.suspension_starts_on !== null) {
      context.addIssue({
        code: 'custom',
        path: ['suspension_starts_on'],
        message: 'Al revocar no hay suspensión que aplicar.',
      });
    }
    if ((input.decision === 'suspension') !== (input.suspension_days !== null)) {
      context.addIssue({
        code: 'custom',
        path: ['suspension_days'],
        message: 'Indique los días solo cuando cambia la sanción por una suspensión más corta.',
      });
    }
  });

export type AppealDisciplinary = z.infer<typeof appealDisciplinarySchema>;
export type ResolveAppeal = z.infer<typeof resolveAppealSchema>;
