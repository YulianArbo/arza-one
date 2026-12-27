import { z } from 'zod';

import { dateSchema, enumOf, fileId, idSchema, optional, text } from './employee-record-fields.js';
import { personalPhoneSchema } from './self-service.js';

// Estudios, experiencia, referencias y antecedentes de la ficha del colaborador (B52).

export const STUDY_LEVELS = {
  secondary: 'Bachiller',
  technical: 'Técnico',
  technologist: 'Tecnólogo',
  undergraduate: 'Pregrado',
  specialization: 'Especialización',
  masters: 'Maestría',
  doctorate: 'Doctorado',
  course: 'Curso',
  certification: 'Certificación',
} as const;

export const VERIFICATION_STATUS = {
  verified: 'Verificado',
  in_review: 'Por revisar',
  missing_support: 'Falta soporte',
} as const;
export type VerificationStatus = keyof typeof VERIFICATION_STATUS;

const itemId = idSchema.describe('Lo crea quien agrega la fila; identifica el registro al editar');

export const studySchema = z
  .strictObject({
    id: itemId,
    level: enumOf(STUDY_LEVELS),
    title: text(2, 200),
    institution: text(2, 200),
    finished_on: dateSchema,
    hours: z.number().int().positive().max(20_000).nullable().default(null),
    support_file_id: fileId,
  })
  .refine((study) => study.level !== 'course' || study.hours !== null, {
    path: ['hours'],
    message: 'Escriba las horas del curso.',
  });

export const experienceSchema = z
  .strictObject({
    id: itemId,
    company: text(2, 200),
    position: text(2, 160),
    starts_on: dateSchema,
    ends_on: dateSchema.nullable().default(null).describe('Vacío si es el trabajo actual'),
    support_file_id: fileId,
  })
  .refine((job) => job.ends_on === null || job.ends_on >= job.starts_on, {
    path: ['ends_on'],
    message: 'Debe ser igual o posterior a la fecha de inicio.',
  });

export const REFERENCE_TYPES = { work: 'Laboral', personal: 'Personal' } as const;
/** Las relaciones corrientes; se puede escribir otra. */
export const REFERENCE_RELATIONSHIPS = [
  'Jefe inmediato',
  'Compañero(a) de trabajo',
  'Persona a cargo',
  'Talento humano de la empresa',
  'Cliente',
  'Proveedor',
  'Docente',
  'Compañero(a) de estudio',
  'Amigo(a)',
  'Vecino(a)',
  'Familiar',
  'Arrendador(a)',
  'Líder comunitario o religioso',
] as const;
export const REFERENCE_RESULTS = {
  confirmed: 'Confirmada',
  no_answer: 'No contestó',
  negative: 'Negativa',
} as const;
export const BACKGROUND_SOURCES = {
  police: 'Policía Nacional',
  attorney: 'Procuraduría',
  comptroller: 'Contraloría',
} as const;
export const BACKGROUND_RESULTS = {
  clear: 'Sin anotaciones',
  flagged: 'Con anotaciones',
} as const;

export const referenceSchema = z
  .strictObject({
    id: itemId,
    name: text(2, 160),
    type: enumOf(REFERENCE_TYPES),
    relationship: text(2, 120),
    phone: personalPhoneSchema,
    checked_on: dateSchema.nullable().default(null),
    result: enumOf(REFERENCE_RESULTS).nullable().default(null),
    note: optional(500),
  })
  .refine((reference) => (reference.checked_on === null) === (reference.result === null), {
    path: ['result'],
    message: 'Registre la fecha y el resultado de la verificación.',
  });

/** Solo queda la fecha, quién consultó y el resultado: el certificado no se pide ni se guarda. */
export const backgroundCheckSchema = z
  .strictObject({
    id: itemId,
    source: enumOf(BACKGROUND_SOURCES),
    checked_on: dateSchema,
    result: enumOf(BACKGROUND_RESULTS),
    note: optional(500),
  })
  .refine((check) => check.result === 'clear' || check.note !== null, {
    path: ['note'],
    message: 'Describa la anotación.',
  });

export type Study = z.infer<typeof studySchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type EmployeeReference = z.infer<typeof referenceSchema>;
export type BackgroundCheck = z.infer<typeof backgroundCheckSchema>;
