import { z } from 'zod';

// Reglamento Interno de Trabajo en «Mi perfil» (ajuste del 20/12/2026). Talento humano o la
// Dirección escogen cuál documento de la gestión documental es el reglamento, por su código; todo
// colaborador interno ve su versión vigente, abre el PDF y confirma que la leyó. Cuando se publica
// una versión nueva, el perfil la muestra sola y pide confirmar de nuevo.

const dateTime = z.iso.datetime({ offset: true });

/** Documento escogido como reglamento, tal como lo muestra el perfil. */
export const workRulesDocumentSchema = z.object({
  id: z.uuid(),
  code: z.string().describe('Código del documento, p. ej. RIT-001'),
  title: z.string(),
});

/** Versión vigente del reglamento: la que se lee y se confirma. */
export const workRulesVersionSchema = z.object({
  id: z.uuid(),
  label: z.string().describe('Versión, p. ej. 00'),
  published_at: dateTime.nullable().describe('Cuándo se publicó (fecha de vigencia)'),
  pdf_ready: z.boolean().describe('Si ya se puede abrir el PDF'),
});

/** Lo que ve el colaborador en «Mi perfil». */
export const myWorkRulesSchema = z.object({
  document: workRulesDocumentSchema.nullable().describe('Nulo si no hay reglamento escogido'),
  version: workRulesVersionSchema.nullable().describe('Nula si no hay versión vigente'),
  acknowledged_at: dateTime
    .nullable()
    .describe('Cuándo confirmó que leyó la versión vigente; nulo si no lo ha hecho'),
});

/** Lo que ve quien escoge el reglamento. */
export const workRulesSettingSchema = z.object({
  document: workRulesDocumentSchema.nullable(),
  version: z
    .number()
    .int()
    .positive()
    .nullable()
    .describe('Versión del ajuste; nula si nunca se guardó'),
});

export const saveWorkRulesSettingSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .min(2, 'Escriba el código del documento, por ejemplo RIT-001.')
    .max(40)
    .describe('Código del documento en la gestión documental'),
});

export type WorkRulesDocument = z.infer<typeof workRulesDocumentSchema>;
export type WorkRulesVersion = z.infer<typeof workRulesVersionSchema>;
export type MyWorkRules = z.infer<typeof myWorkRulesSchema>;
export type WorkRulesSetting = z.infer<typeof workRulesSettingSchema>;
export type SaveWorkRulesSetting = z.infer<typeof saveWorkRulesSettingSchema>;
