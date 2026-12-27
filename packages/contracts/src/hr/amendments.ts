import { z } from 'zod';

import { moneySchema } from '../finance/money.js';
import { amendmentTermsSchema, contractPreparationSchema } from './contract-terms.js';
import { contractSignerSchema } from './employees.js';
import { hrRefSchema, workModeSchema } from './selection.js';

// Prórrogas y otrosíes del contrato laboral (B51, E4.2, decisiones 20 a 22 y 28 a 32). Talento
// Humano prepara la modificación con su PDF; firman el colaborador y la persona de la Dirección
// elegida y, firmada, la plataforma aplica el cambio en la fecha de efecto. Hay una sola
// modificación abierta por colaborador.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);

function enumOf<T extends Record<string, unknown>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);
}

export const CONTRACT_AMENDMENT_KINDS = {
  extension: 'Prórroga',
  position_salary: 'Otrosí de cargo y salario',
  work_mode: 'Otrosí de modalidad de trabajo',
} as const;
export type ContractAmendmentKind = keyof typeof CONTRACT_AMENDMENT_KINDS;
export const contractAmendmentKindSchema = enumOf(CONTRACT_AMENDMENT_KINDS);

export const CONTRACT_AMENDMENT_STATUS = {
  preparing: 'En preparación',
  in_signature: 'En firma',
  signed: 'Firmada, pendiente de aplicar',
  applied: 'Aplicada',
  rejected: 'Rechazada',
  expired: 'Vencida',
  cancelled: 'Anulada',
} as const;
export type ContractAmendmentStatus = keyof typeof CONTRACT_AMENDMENT_STATUS;
export const contractAmendmentStatusSchema = enumOf(CONTRACT_AMENDMENT_STATUS);

/** Estados de una modificación abierta: solo puede haber una por colaborador (decisión 31). */
export const OPEN_AMENDMENT_STATUSES: readonly ContractAmendmentStatus[] = [
  'preparing',
  'in_signature',
  'signed',
];

const salaryBandSchema = z
  .string()
  .trim()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, 'Opción inválida')
  .describe('Código del catálogo «Bandas salariales»');

/** Prórroga: solo la nueva fecha de terminación; rige al quedar firmada. */
export const extensionChangeSchema = z.strictObject({
  kind: z.literal('extension'),
  new_ends_on: dateSchema.describe('Nueva fecha de terminación del contrato'),
});

/** Otrosí de cargo y salario: nuevo cargo principal, banda y salario desde la fecha de efecto. */
export const positionSalaryChangeSchema = z.strictObject({
  kind: z.literal('position_salary'),
  effective_on: dateSchema.describe('Desde cuándo rige el cambio'),
  position_id: idSchema.describe('Nuevo cargo principal'),
  salary_band: salaryBandSchema,
  salary: moneySchema.describe('Nuevo salario mensual en pesos'),
});

/** Otrosí de modalidad de trabajo, desde la fecha de efecto (decisión 29). */
export const workModeChangeSchema = z.strictObject({
  kind: z.literal('work_mode'),
  effective_on: dateSchema.describe('Desde cuándo rige el cambio'),
  work_mode: workModeSchema,
});

/** El cambio que hace la modificación, según su tipo. */
export const contractAmendmentChangeSchema = z.discriminatedUnion('kind', [
  extensionChangeSchema,
  positionSalaryChangeSchema,
  workModeChangeSchema,
]);

/** Lo que pide Talento Humano para preparar la modificación. */
export const prepareContractAmendmentSchema = z.strictObject({
  change: contractAmendmentChangeSchema,
  file_id: idSchema
    .nullable()
    .default(null)
    .describe('PDF propio de la modificación; vacío para generarlo con el formato oficial'),
  terms: amendmentTermsSchema
    .nullable()
    .default(null)
    .describe('Condiciones del formato oficial AN-GTH-001 o AN-GTH-002'),
  company_signer_id: idSchema.describe('Persona de la Dirección que firma por la empresa'),
  message: textSchema(1, 1000).nullable().default(null),
});

/**
 * El formato oficial de cada cambio; null si no existe (la prórroga y las modalidades distintas
 * del teletrabajo): esos se adjuntan en PDF.
 */
export function amendmentFormatOf(
  change: Pick<ContractAmendmentChange, 'kind'> & { readonly work_mode?: string },
): 'telework' | 'position' | null {
  if (change.kind === 'position_salary') return 'position';
  return change.kind === 'work_mode' && change.work_mode === 'telework' ? 'telework' : null;
}

/** Los valores de un lado de la modificación: lo que había o lo que queda. */
const amendmentSideSchema = z.object({
  ends_on: dateSchema.nullable(),
  position: hrRefSchema.nullable(),
  salary_band_label: z.string().nullable(),
  /** El salario exacto: null para quien no tiene el permiso de ver salarios. */
  salary: moneySchema.nullable(),
  work_mode: workModeSchema.nullable(),
});

export const contractAmendmentSchema = z.object({
  id: idSchema,
  code: z.string(),
  envelope_code: z.string().nullable(),
  kind: contractAmendmentKindSchema,
  /** Fecha de efecto; null en la prórroga, que rige al quedar firmada (decisión 28). */
  effective_on: dateSchema.nullable(),
  new_terms: amendmentSideSchema,
  /** Lo que había antes; se llena al aplicar el cambio. */
  previous_terms: amendmentSideSchema.nullable(),
  status: contractAmendmentStatusSchema,
  signers: z.array(contractSignerSchema),
  /** El PDF que se genera con el formato oficial, antes de enviarlo a firma (B52). */
  preparation: contractPreparationSchema
    .pick({ format_code: true, document: true })
    .nullable()
    .default(null),
  sign_by: dateSchema,
  signed_on: dateSchema.nullable(),
  applied_at: z.iso.datetime({ offset: true }).nullable(),
  closed_reason: z.string().nullable(),
  /** A quien consulta le toca firmar por la empresa. */
  my_turn: z.boolean(),
  /** Puede descargar el PDF; el colaborador, solo cuando ya está firmada (decisión 30). */
  document_available: z.boolean(),
  /** Certificado de evidencias: Talento Humano y quien firmó por la empresa (decisión 30). */
  evidence_available: z.boolean(),
  version: z.number().int().positive(),
});

export const contractAmendmentListResponseSchema = z.object({
  data: z.array(contractAmendmentSchema),
});

export const contractAmendmentCreatedSchema = z.object({ id: idSchema, code: z.string() });

export const signContractAmendmentSchema = z.strictObject({
  accept: z.literal(true, 'Marque la casilla para firmar.'),
});

export const cancelContractAmendmentSchema = z.strictObject({ reason: textSchema(3, 1000) });

export type ContractAmendmentChange = z.infer<typeof contractAmendmentChangeSchema>;
export type PrepareContractAmendment = z.infer<typeof prepareContractAmendmentSchema>;
export type ContractAmendmentTerms = z.infer<typeof amendmentSideSchema>;
export type ContractAmendment = z.infer<typeof contractAmendmentSchema>;
export type ContractAmendmentCreated = z.infer<typeof contractAmendmentCreatedSchema>;
export type SignContractAmendment = z.infer<typeof signContractAmendmentSchema>;
export type CancelContractAmendment = z.infer<typeof cancelContractAmendmentSchema>;
