import { z } from 'zod';

import { moneySchema } from '../finance/money.js';
import type { ContractDates, ContractType } from './contract-dates.js';

// Condiciones particulares de los contratos laborales (B52, etapa 4). La plataforma llena el Word
// oficial con la ficha del colaborador y con lo que se pide aquí, según el tipo de contrato. Las
// fechas de ingreso y de terminación, el cargo y el salario salen del contrato: no se repiten.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `Escriba al menos ${String(min)} caracteres.`)
    .max(max);

function enumOf<T extends Record<string, unknown>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);
}

/** El formato oficial de cada tipo de contrato y de cada otrosí. */
export const CONTRACT_FORMATS = {
  indefinite: 'CT-GTH-001',
  fixed: 'CT-GTH-004',
  work: 'CT-GTH-005',
  apprenticeship: 'CT-GTH-003',
} as const satisfies Record<ContractType, string>;

export const PAY_FREQUENCIES = { monthly: 'Mensual', biweekly: 'Quincenal' } as const;
export const TRAINING_MODES = {
  traditional: 'Tradicional (etapa lectiva y etapa práctica)',
  dual: 'Dual',
} as const;
export const TRAINING_LEVELS = {
  operator: 'Operario',
  assistant: 'Auxiliar',
  technician: 'Técnico',
  technologist: 'Tecnólogo',
  professional: 'Profesional',
} as const;
export const GUARDIAN_RELATIONSHIPS = {
  father: 'Padre',
  mother: 'Madre',
  guardian: 'Tutor',
} as const;

/** Edad mínima para el contrato de aprendizaje; de 15 a 17 años exige la autorización. */
export const MIN_APPRENTICE_AGE = 15;
const MAX_TRIAL_DAYS = 60;
const DAY_MS = 86_400_000;

const workplaceFields = {
  workplace: text(3, 240).describe('Dirección de la oficina o del sitio remoto'),
  schedule: text(3, 240).describe('Días y horas de trabajo acordados'),
};

const laborFields = {
  ...workplaceFields,
  pay_frequency: enumOf(PAY_FREQUENCIES),
  integral_salary: z.boolean().default(false),
  transport_aid: z.boolean().default(false).describe('Auxilio de transporte o de conectividad'),
  work_clothing: z.boolean().default(false).describe('Dotación'),
  trust_position: z.boolean().default(false).describe('Cargo de dirección, confianza o manejo'),
};

const trialDays = z.coerce
  .number({ error: 'Escriba un número de días.' })
  .int()
  .min(0)
  .max(MAX_TRIAL_DAYS, 'El período de prueba nunca supera dos meses.')
  .describe('Días del período de prueba; cero si no se pacta');

export const indefiniteTermsSchema = z.strictObject({
  type: z.literal('indefinite'),
  ...laborFields,
  functions: text(10, 4000).describe('Funciones principales del cargo'),
});

export const fixedTermsSchema = z.strictObject({
  type: z.literal('fixed'),
  ...laborFields,
  cause: text(10, 1000).describe('Necesidad temporal que justifica el término fijo'),
  trial_days: trialDays,
});

export const workTermsSchema = z.strictObject({
  type: z.literal('work'),
  ...laborFields,
  work_description: text(20, 2000).describe('Obra o labor, precisa y detallada'),
  deliverables: text(5, 2000).describe('Entregables o hitos que integran la obra'),
  completion_criterion: text(10, 1000).describe('Hecho objetivo con el que termina la obra'),
  estimated_months: z.coerce
    .number({ error: 'Escriba un número de meses.' })
    .int()
    .min(1)
    .max(120)
    .describe('Duración estimada; es una referencia, no una fecha de terminación'),
  trial_days: trialDays,
});

/** Quien representa al aprendiz de 15 a 17 años y la autorización del Inspector de Trabajo. */
export const minorAuthorizationSchema = z.strictObject({
  guardian_name: text(3, 160),
  guardian_document: text(5, 40).describe('Tipo y número de documento'),
  guardian_relationship: enumOf(GUARDIAN_RELATIONSHIPS),
  guardian_email: z.email('Escriba un correo válido.').max(160).describe('Aquí llega la firma'),
  number: text(1, 60).describe('Número de la autorización del Inspector de Trabajo'),
  issued_on: dateSchema.describe('Fecha de la autorización'),
  file_id: idSchema.describe('Autorización en PDF, ya revisada por el antivirus'),
});

export const apprenticeshipTermsSchema = z.strictObject({
  type: z.literal('apprenticeship'),
  ...workplaceFields,
  institution: text(3, 160).describe('SENA o institución autorizada'),
  center: text(2, 160),
  program: text(3, 200),
  level: enumOf(TRAINING_LEVELS),
  training_mode: enumOf(TRAINING_MODES),
  enrollment: text(1, 60).describe('Ficha o código de matrícula'),
  school_starts_on: dateSchema,
  school_ends_on: dateSchema,
  practice_starts_on: dateSchema,
  practice_ends_on: dateSchema,
  weekly_hours: z.coerce
    .number({ error: 'Escriba un número de horas.' })
    .int()
    .min(1)
    .max(40, 'La jornada del aprendiz no supera 40 horas semanales.'),
  tutor_name: text(3, 160),
  tutor_position: text(2, 160),
  practice_area: text(3, 200),
  sena_quota: z.boolean().default(false).describe('Cuenta para la cuota obligatoria de aprendices'),
  minor: minorAuthorizationSchema.nullable().default(null),
});

export const contractTermsSchema = z.discriminatedUnion('type', [
  indefiniteTermsSchema,
  fixedTermsSchema,
  workTermsSchema,
  apprenticeshipTermsSchema,
]);
export type ContractTerms = z.infer<typeof contractTermsSchema>;
export type MinorAuthorization = z.infer<typeof minorAuthorizationSchema>;

/** Días corridos entre dos fechas, contando la primera y la última. */
export function termDays(startsOn: string, endsOn: string): number {
  return Math.round((Date.parse(endsOn) - Date.parse(startsOn)) / DAY_MS) + 1;
}

/** El máximo legal del período de prueba: la quinta parte del plazo, sin pasar de dos meses. */
export function maxTrialDays(days: number): number {
  return Math.min(MAX_TRIAL_DAYS, Math.floor(days / 5));
}

export interface TermsProblem {
  readonly field: string;
  readonly message: string;
}

function trialProblem(terms: { readonly trial_days: number }, days: number): TermsProblem | null {
  const max = maxTrialDays(days);
  if (terms.trial_days <= max) return null;
  const message = `El período de prueba no puede superar ${String(max)} días en este contrato.`;
  return { field: 'trial_days', message };
}

function apprenticeProblem(
  terms: Extract<ContractTerms, { type: 'apprenticeship' }>,
  { endsOn }: ContractDates,
): TermsProblem | null {
  if (terms.school_ends_on < terms.school_starts_on) {
    return { field: 'school_ends_on', message: 'La etapa lectiva termina antes de empezar.' };
  }
  if (terms.practice_ends_on < terms.practice_starts_on) {
    return { field: 'practice_ends_on', message: 'La etapa práctica termina antes de empezar.' };
  }
  if (endsOn !== null && terms.practice_ends_on > endsOn) {
    const message = 'La etapa práctica debe terminar, a más tardar, con el contrato.';
    return { field: 'practice_ends_on', message };
  }
  return null;
}

/** Lo primero que impide usar esas condiciones con las fechas del contrato; null si está bien. */
export function termsProblem(terms: ContractTerms, dates: ContractDates): TermsProblem | null {
  if (terms.type === 'indefinite') return null;
  if (terms.type === 'apprenticeship') return apprenticeProblem(terms, dates);
  if (terms.type === 'work') return trialProblem(terms, terms.estimated_months * 30);
  return dates.endsOn === null ? null : trialProblem(terms, termDays(dates.startsOn, dates.endsOn));
}

/** Horas semanales que puede trabajar un aprendiz menor de edad (CT-GTH-003, cláusula 19). */
export function maxApprenticeHours(age: number): number {
  return age < 17 ? 30 : 40;
}

// ------------------------------------------------------------------------------------- Otrosíes

export const TELEWORK_KINDS = {
  autonomous: 'Autónomo',
  mobile: 'Móvil',
  supplementary: 'Suplementario',
} as const;
export const POSITION_CHANGE_KINDS = {
  promotion: 'Ascenso',
  raise: 'Promoción salarial',
  transfer: 'Traslado',
  acting: 'Encargo',
} as const;

/** AN-GTH-001: otrosí de teletrabajo. */
export const teleworkTermsSchema = z.strictObject({
  kind: z.literal('telework'),
  first_time: z.boolean().default(false).describe('Primera vez en esta modalidad'),
  telework_kind: enumOf(TELEWORK_KINDS),
  workplace: text(3, 240).describe('Dirección del sitio de teletrabajo'),
  days: text(3, 160).describe('Días de la semana en teletrabajo'),
  schedule: text(3, 240),
  equipment: text(2, 1000).describe('Equipos que entrega la empresa'),
  software: text(2, 1000).describe('Programas y licencias asignados'),
  connectivity: text(3, 240).describe('Requisitos mínimos de internet'),
  monthly_aid: moneySchema.describe('Auxilio mensual de conectividad en pesos'),
});

/** AN-GTH-002: otrosí de cargo, funciones y salario. */
export const positionChangeTermsSchema = z.strictObject({
  kind: z.literal('position'),
  change_kind: enumOf(POSITION_CHANGE_KINDS),
  manager: text(2, 160).describe('Cargo del jefe inmediato'),
  acting_until: text(3, 240).nullable().default(null).describe('Duración, solo en un encargo'),
  mobility_request: text(3, 60).nullable().default(null).describe('Código MOV-AAAA-NN'),
});

export const amendmentTermsSchema = z
  .discriminatedUnion('kind', [teleworkTermsSchema, positionChangeTermsSchema])
  .refine(
    (terms) =>
      terms.kind !== 'position' || terms.change_kind !== 'acting' || terms.acting_until !== null,
    { path: ['acting_until'], message: 'Escriba hasta cuándo va el encargo.' },
  );
export type AmendmentDocumentTerms = z.infer<typeof amendmentTermsSchema>;

export const AMENDMENT_FORMATS = {
  telework: 'AN-GTH-001',
  position: 'AN-GTH-002',
} as const satisfies Record<AmendmentDocumentTerms['kind'], string>;

// ------------------------------------------------------------------------ El documento generado

/** Cómo va el PDF que arma la plataforma con el Word oficial. */
export const DOCUMENT_DRAFT_STATUS = {
  none: 'Sin generar',
  pending: 'Generando el PDF',
  ready: 'Listo para revisar',
  failed: 'No se pudo generar',
} as const;
export type DocumentDraftStatus = keyof typeof DOCUMENT_DRAFT_STATUS;

export const saveContractTermsSchema = z.strictObject({ terms: contractTermsSchema });
export const sendContractSchema = z.strictObject({
  reviewed: z.literal(true, 'Confirme que revisó el PDF.'),
});

/** El contrato que se está preparando: solo lo ve quien prepara las vinculaciones. */
export const contractPreparationSchema = z.object({
  format_code: z.string().describe('Formato oficial, como CT-GTH-004'),
  format_ready: z.boolean().describe('El formato está publicado con su Word oficial'),
  terms: contractTermsSchema.nullable(),
  missing: z.array(z.string()).describe('Lo que falta en la ficha para llenar el formato'),
  document: enumOf(DOCUMENT_DRAFT_STATUS),
});
export type ContractPreparation = z.infer<typeof contractPreparationSchema>;
