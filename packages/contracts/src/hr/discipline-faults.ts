import { z } from 'zod';

// Faltas del Reglamento Interno de Trabajo (B51, E6.1, decisión 51). Talento humano las registra
// tal como las dice el reglamento vigente, con su gravedad y las sanciones que prevé: un proceso
// solo puede imputar faltas del catálogo y la decisión solo puede imponer una sanción que el
// reglamento prevé para la falta probada (art. 114 del Código Sustantivo del Trabajo).

function enumOf<T extends Record<string, unknown>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);
}

export const FAULT_SEVERITIES = {
  minor: 'Leve',
  serious: 'Grave',
  very_serious: 'Gravísima',
} as const;
export type FaultSeverity = keyof typeof FAULT_SEVERITIES;
export const faultSeveritySchema = enumOf(FAULT_SEVERITIES);

/** Sanciones que una falta del reglamento puede acarrear; el archivo no es sanción. */
export const FAULT_SANCTIONS = {
  warning: 'Llamado de atención',
  suspension: 'Suspensión',
  dismissal: 'Terminación con justa causa',
} as const;
export type FaultSanction = keyof typeof FAULT_SANCTIONS;
export const faultSanctionSchema = enumOf(FAULT_SANCTIONS);

const faultFields = {
  article: z
    .string()
    .trim()
    .min(3, 'Indique el artículo y el numeral del reglamento.')
    .max(80)
    .describe('Artículo y numeral del reglamento, p. ej. «Artículo 45, numeral 3»'),
  description: z
    .string()
    .trim()
    .min(10, 'Copie el texto de la falta tal como lo dice el reglamento.')
    .max(2000),
  severity: faultSeveritySchema,
  sanctions: z
    .array(faultSanctionSchema)
    .min(1, 'Escoja al menos una sanción prevista en el reglamento.')
    .max(3)
    .refine((list) => new Set(list).size === list.length, 'No repita sanciones.'),
};

export const createDisciplinaryFaultSchema = z.strictObject(faultFields);
export const updateDisciplinaryFaultSchema = z.strictObject({
  ...faultFields,
  active: z.boolean(),
});

export const disciplinaryFaultSchema = z.object({
  id: z.uuid(),
  article: z.string(),
  description: z.string(),
  severity: faultSeveritySchema,
  sanctions: z.array(faultSanctionSchema),
  active: z.boolean(),
  version: z.number().int().positive(),
});
export const disciplinaryFaultListResponseSchema = z.object({
  data: z.array(disciplinaryFaultSchema),
});

export type CreateDisciplinaryFault = z.infer<typeof createDisciplinaryFaultSchema>;
export type UpdateDisciplinaryFault = z.infer<typeof updateDisciplinaryFaultSchema>;
export type DisciplinaryFault = z.infer<typeof disciplinaryFaultSchema>;
