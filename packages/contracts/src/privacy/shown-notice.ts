import { z } from 'zod';

// Aviso de privacidad que acompaña a las PQRSF y a las solicitudes sobre datos personales (checklist
// B11; Ley 1581 de 2012, art. 12). Quien las presenta lee el aviso vigente y la solicitud guarda la
// versión exacta que vio, como prueba de haber informado.

export const requestNoticeSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  version_number: z.number().int().positive(),
});

export type RequestNotice = z.infer<typeof requestNoticeSchema>;

export const requestNoticeInfoSchema = z.object({
  notice: requestNoticeSchema
    .nullable()
    .describe('Vacío si la empresa no ha publicado su aviso: la solicitud se recibe igual'),
});

export type RequestNoticeInfo = z.infer<typeof requestNoticeInfoSchema>;

/**
 * Nunca impide presentar la solicitud: es un derecho del titular. Sin el campo queda «no informada»
 * (páginas abiertas antes de este cambio, o un aviso que no alcanzó a cargar).
 */
export const shownNoticeIdSchema = z
  .uuid()
  .nullable()
  .optional()
  .describe('Versión del aviso de privacidad que se mostró; vacío si no había uno publicado');

/** La versión que vio quien presentó la solicitud, para la ficha interna. */
export const registeredNoticeSchema = z
  .object({ title: z.string(), version_number: z.number().int().positive() })
  .nullable()
  .describe('Aviso de privacidad que se le mostró; vacío si no quedó registrado');

export type RegisteredNotice = z.infer<typeof registeredNoticeSchema>;
