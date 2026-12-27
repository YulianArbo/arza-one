import { z } from 'zod';

// Listas oficiales para sugerir mientras se escribe: instituciones educativas, programas y
// ocupaciones. Son de referencia e iguales para toda empresa; lo que falte se escribe a mano.

export const REFERENCE_LISTS = ['institutions', 'programs', 'occupations'] as const;
export type ReferenceList = (typeof REFERENCE_LISTS)[number];

export const referenceListParamsSchema = z.strictObject({ list: z.enum(REFERENCE_LISTS) });

export const referenceListQuerySchema = z.strictObject({
  q: z.string().trim().min(2).max(120).describe('Parte del nombre, sin importar las tildes'),
});

export const referenceListResponseSchema = z.object({
  sources: z.array(
    z.object({
      name: z.string().describe('Entidad y lista de donde sale'),
      date: z.iso.date().describe('Fecha de corte'),
      license: z.string().nullable(),
    }),
  ),
  data: z.array(z.string()).describe('Hasta 50 coincidencias'),
});

export type ReferenceListResponse = z.infer<typeof referenceListResponseSchema>;
