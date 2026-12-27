import { z } from 'zod';

import { moneySchema } from '../finance/money.js';
import { fileEntrySchema, fileResultSchema } from './employee-file.js';
import { recordSectionSchema } from './employee-record.js';
import { contractTypeSchema } from './contract-dates.js';
import { contractPreparationSchema } from './contract-terms.js';
import { hrRefSchema, workModeSchema } from './selection.js';

// Colaboradores, contrato laboral con firma, inducción e historia laboral (B35, ficha 17.13). El
// contrato se firma electrónicamente (primero el colaborador, luego la empresa); con el contrato
// firmado, «Vincular» crea la cuenta, las tareas de inducción, la evaluación médica de ingreso y la
// asignación de equipo. La historia laboral y el salario exacto son información restringida.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) => textSchema(1, max).nullable().default(null);

function enumOf<T extends Record<string, unknown>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);
}

export const EMPLOYEE_STATUS = {
  pending: 'Por vincular',
  active: 'Activo',
  cancelled: 'Vinculación anulada',
  terminated: 'Retirado',
} as const;
export type EmployeeStatus = keyof typeof EMPLOYEE_STATUS;
export const employeeStatusSchema = enumOf(EMPLOYEE_STATUS);

export const EMPLOYEE_ORIGIN = {
  hiring: 'Selección y firma',
  existing: 'Personal que ya trabajaba',
} as const;
export type EmployeeOrigin = keyof typeof EMPLOYEE_ORIGIN;
export const employeeOriginSchema = enumOf(EMPLOYEE_ORIGIN);

export const EMPLOYMENT_CONTRACT_STATUS = {
  preparing: 'Preparando el contrato',
  in_signature: 'En firma',
  signed: 'Firmado',
  cancelled: 'Anulado',
  registered: 'Registrado, firmado antes de la plataforma',
} as const;
export type EmploymentContractStatus = keyof typeof EMPLOYMENT_CONTRACT_STATUS;
export const employmentContractStatusSchema = enumOf(EMPLOYMENT_CONTRACT_STATUS);

/** Días que tienen el colaborador y la empresa para firmar el contrato laboral. */
export const HIRING_SIGNATURE_DAYS = 10;

/** Quién responde por una tarea de inducción. */
export type OnboardingResponsible = 'hr' | 'sst' | 'assets' | 'manager';

/**
 * Tareas que crea la vinculación (ficha 17.13 y numeral 13.3 «employee.hired»). La evaluación
 * médica solo registra que se hizo: el concepto de aptitud llega con el módulo de SST (B37).
 */
export const ONBOARDING_TASKS = {
  medical_exam: {
    label: 'Evaluación médica ocupacional de ingreso',
    responsible: 'sst',
    due_days: 0,
  },
  equipment: { label: 'Asignación de equipo y activos', responsible: 'assets', due_days: 0 },
  social_security: {
    label: 'Afiliaciones a seguridad social (salud, pensión, riesgos laborales y caja)',
    responsible: 'hr',
    due_days: 0,
  },
  induction: {
    label: 'Inducción institucional: sistema de gestión, políticas y Reglamento Interno de Trabajo',
    responsible: 'hr',
    due_days: 5,
  },
  sst_induction: {
    label: 'Inducción en seguridad y salud en el trabajo',
    responsible: 'sst',
    due_days: 5,
  },
  job_training: { label: 'Entrenamiento en el cargo', responsible: 'manager', due_days: 30 },
} as const satisfies Record<
  string,
  { label: string; responsible: OnboardingResponsible; due_days: number }
>;
export type OnboardingTaskKind = keyof typeof ONBOARDING_TASKS;
export const onboardingTaskKindSchema = enumOf(ONBOARDING_TASKS);

/** Las inducciones se cierran con un soporte revisado por el antivirus (B51, decisión 61). */
const SUPPORTED_TASKS: readonly string[] = ['induction', 'sst_induction'];
export function onboardingSupportRequired(kind: string): boolean {
  return SUPPORTED_TASKS.includes(kind);
}

export const employeeSchema = z.object({
  id: idSchema,
  name: z.string(),
  position: hrRefSchema,
  hire_date: dateSchema,
  contract_type: contractTypeSchema,
  work_mode: workModeSchema,
  status: employeeStatusSchema,
  /** hiring: candidatura con firma; existing: personal que ya trabajaba (B51). */
  origin: employeeOriginSchema,
  /** La cuenta del colaborador; existe desde que se vincula. */
  user_id: idSchema.nullable(),
  candidate_id: idSchema.nullable(),
  /** Tiene la foto que puso Talento Humano (B51); la de la cuenta es aparte. */
  has_photo: z.boolean(),
  /** Sede de trabajo (B51, E7, decisión 58); null si no se ha indicado. */
  site: hrRefSchema.nullable(),
  version: z.number().int().positive(),
});

/** Talento Humano indica la sede de trabajo, o la quita (B51, E7, decisión 58). */
export const setEmployeeSiteSchema = z.strictObject({
  site_id: idSchema.nullable().describe('Sede de trabajo; null para quitarla'),
});
export type SetEmployeeSite = z.infer<typeof setEmployeeSiteSchema>;

export const contractSignerSchema = z.object({
  name: z.string(),
  role: z.string(),
  status: z.enum(['waiting', 'pending', 'signed', 'rejected']),
});

export const employmentContractSchema = z.object({
  id: idSchema,
  record_code: z.string().nullable(),
  envelope_code: z.string().nullable(),
  type: contractTypeSchema,
  starts_on: dateSchema,
  ends_on: dateSchema.nullable(),
  salary_band: z.string(),
  salary_band_label: z.string(),
  /** El salario exacto: null para quien no tiene el permiso de ver salarios. */
  salary: moneySchema.nullable(),
  status: employmentContractStatusSchema,
  signers: z.array(contractSignerSchema),
  /** Fecha límite de firma; null en un contrato registrado (B51). */
  sign_by: dateSchema.nullable(),
  signed_on: dateSchema.nullable(),
  closed_reason: z.string().nullable(),
  /** A quien consulta le toca firmar por la empresa. */
  my_turn: z.boolean(),
  /** Se puede descargar el PDF: lo ve Talento humano y quien firma por la empresa. */
  document_available: z.boolean(),
  /**
   * Se puede descargar el certificado de evidencias de la firma electrónica: lo ven Talento
   * Humano y quien firma por la empresa (B51, decisión 26).
   */
  evidence_available: z.boolean(),
  /**
   * Ítems 1 a 8 de RE-GTH-002 que faltan antes de que la Dirección firme el contrato inicial
   * (B51, decisión 23), como «1. Cédula…». Vacío si no falta nada o si no se está firmando.
   */
  pending_before_signing: z.array(z.string()),
  /** El contrato que se arma con el formato oficial, antes de enviarlo a firma (B52). */
  preparation: contractPreparationSchema.nullable().default(null),
  version: z.number().int().positive(),
});

export const onboardingTaskSchema = z.object({
  id: idSchema,
  employee: hrRefSchema,
  kind: onboardingTaskKindSchema,
  title: z.string(),
  responsible: hrRefSchema.nullable(),
  due_on: dateSchema,
  done_on: dateSchema.nullable(),
  note: z.string().nullable(),
  support_required: z.boolean().describe('Se cierra con un soporte (decisión 61)'),
  has_support: z.boolean(),
  version: z.number().int().positive(),
});

export const employeeDetailResponseSchema = z.object({
  employee: employeeSchema,
  document: z.string().nullable().default(null).describe('Tipo y número de documento'),
  area: z.string().nullable().default(null).describe('Proceso o área del cargo'),
  pending_sections: z
    .array(recordSectionSchema)
    .default([])
    .describe('Pestañas de la ficha que nadie ha diligenciado'),
  email: z.string().nullable().describe('Correo de trabajo de la cuenta'),
  contract: employmentContractSchema.nullable(),
  /** La historia laboral (RE-GTH-002): null para quien no tiene el permiso restringido. */
  file: z.array(fileEntrySchema).nullable(),
  file_result: fileResultSchema.nullable(),
  onboarding: z.array(onboardingTaskSchema),
});

export const employeeListResponseSchema = z.object({ data: z.array(employeeSchema) });

/** Quien puede firmar por la empresa: personas activas de la Dirección; «ready» si ya pueden. */
export const companySignerOptionSchema = z.object({
  id: idSchema,
  name: z.string(),
  ready: z.boolean(),
});
export const companySignerListResponseSchema = z.object({
  data: z.array(companySignerOptionSchema),
});

export const onboardingTaskListQuerySchema = z.strictObject({
  pending: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true')
    .describe('Solo las tareas sin hacer'),
});

export const cancelHiringSchema = z.strictObject({ reason: textSchema(3, 1000) });

export const completeOnboardingTaskSchema = z.strictObject({
  done_on: dateSchema,
  note: optionalText(1000),
  support_file_id: idSchema
    .nullable()
    .default(null)
    .describe('Soporte ya revisado por el antivirus; obligatorio en las inducciones'),
});

export const signHiringSchema = z.strictObject({
  accept: z.literal(true, 'Marque la casilla para firmar.'),
});

export const rejectHiringSchema = z.strictObject({ reason: textSchema(3, 1000) });

/** PDF de un contrato registrado que no lo tenía (B51, decisión 24). */
export const attachContractDocumentSchema = z.strictObject({
  file_id: idSchema.describe(
    'PDF del contrato vigente, cargado por usted y revisado por el antivirus',
  ),
});
export type AttachContractDocument = z.infer<typeof attachContractDocumentSchema>;

export type Employee = z.infer<typeof employeeSchema>;
export type ContractSigner = z.infer<typeof contractSignerSchema>;
export type EmploymentContract = z.infer<typeof employmentContractSchema>;
export type OnboardingTask = z.infer<typeof onboardingTaskSchema>;
export type EmployeeDetail = z.infer<typeof employeeDetailResponseSchema>;
export type CompanySignerOption = z.infer<typeof companySignerOptionSchema>;
export type OnboardingTaskListQuery = z.infer<typeof onboardingTaskListQuerySchema>;
export type CancelHiring = z.infer<typeof cancelHiringSchema>;
export type CompleteOnboardingTask = z.infer<typeof completeOnboardingTaskSchema>;
export type RejectHiring = z.infer<typeof rejectHiringSchema>;
