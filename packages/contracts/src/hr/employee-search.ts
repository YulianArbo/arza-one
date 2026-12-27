import { z } from 'zod';

import { idSchema, text } from './employee-record-fields.js';

// Búsqueda de colaboradores y registro de consultas de la ficha (B52).

/** Letras y números sin espacios, con al menos un número: es un documento. */
export function isDocumentQuery(query: string): boolean {
  return /^[A-Za-z0-9.-]{4,20}$/u.test(query) && /\d/u.test(query);
}

export const SEARCH_TOO_SHORT =
  'Escriba el número de documento completo, o el nombre y al menos un apellido.';

/** Documento completo, o nombre y al menos un apellido (decisión del propietario, 22/12/2026). */
export const searchEmployeesSchema = z.strictObject({
  query: text(1, 160).refine(
    (query) =>
      isDocumentQuery(query) || query.split(/\s+/u).filter((word) => word.length > 1).length >= 2,
    SEARCH_TOO_SHORT,
  ),
  active_only: z.boolean().default(false),
});

export const EMPLOYEE_SEARCH_LIMIT = 10;

export const employeeSearchResponseSchema = z.object({
  data: z
    .array(
      z.object({
        id: idSchema,
        name: z.string(),
        position: z.string(),
        site: z.string().nullable(),
        document_last4: z.string().nullable(),
      }),
    )
    .max(EMPLOYEE_SEARCH_LIMIT),
});

export const employeeAccessLogQuerySchema = z.strictObject({
  cursor: z
    .string()
    .regex(/^\d{1,18}$/u)
    .optional(),
});

export const employeeAccessLogSchema = z.object({
  data: z.array(
    z.object({
      id: idSchema,
      occurred_at: z.iso.datetime({ offset: true }),
      person: z.string(),
      section: z.string(),
    }),
  ),
  next_cursor: z.string().nullable(),
});

export type SearchEmployees = z.infer<typeof searchEmployeesSchema>;
export type EmployeeSearchResponse = z.infer<typeof employeeSearchResponseSchema>;
export type EmployeeAccessLog = z.infer<typeof employeeAccessLogSchema>;
