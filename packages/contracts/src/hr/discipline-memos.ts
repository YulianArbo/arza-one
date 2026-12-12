import { z } from 'zod';

import { hrRefSchema } from './selection.js';

// Memorando de instrucción (B51, E6.2, decisión 54). Talento humano da por escrito una
// instrucción o una orientación sobre cómo hacer el trabajo. No es una sanción: no reprocha una
// falta, no se anota como sanción en la historia laboral y no cuenta como sanción anterior para la
// suspensión (art. 112 del CST). Si hay una falta, se abre un proceso disciplinario. El
// colaborador lo lee en «Mi espacio», confirma la lectura y puede responder por escrito una vez.
// El texto va cifrado y cada consulta queda en la auditoría.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);

export const issueDisciplinaryMemoSchema = z.strictObject({
  employee_id: idSchema,
  subject: textSchema(5, 200).describe('Asunto: la instrucción en pocas palabras'),
  body: textSchema(20, 8000).describe('La instrucción o la orientación, con su porqué'),
});

export const replyDisciplinaryMemoSchema = z.strictObject({
  reply: textSchema(10, 4000).describe('Su respuesta o sus observaciones'),
});

/** Lo que se ve del memorando sin abrirlo. */
export const disciplinaryMemoSummarySchema = z.object({
  id: idSchema,
  code: z.string(),
  employee: hrRefSchema,
  issued_on: dateSchema,
  read_on: dateSchema.nullable(),
  replied_on: dateSchema.nullable(),
  pdf_ready: z.boolean(),
  version: z.number().int().positive(),
});

/** El memorando completo; cada consulta queda en la auditoría. */
export const disciplinaryMemoSchema = disciplinaryMemoSummarySchema.extend({
  subject: z.string(),
  body: z.string(),
  reply: z.string().nullable(),
});

export const disciplinaryMemoListResponseSchema = z.object({
  data: z.array(disciplinaryMemoSummarySchema),
});
export const ownDisciplinaryMemoListResponseSchema = z.object({
  data: z.array(disciplinaryMemoSchema),
});

export type IssueDisciplinaryMemo = z.infer<typeof issueDisciplinaryMemoSchema>;
export type ReplyDisciplinaryMemo = z.infer<typeof replyDisciplinaryMemoSchema>;
export type DisciplinaryMemoSummary = z.infer<typeof disciplinaryMemoSummarySchema>;
export type DisciplinaryMemo = z.infer<typeof disciplinaryMemoSchema>;
