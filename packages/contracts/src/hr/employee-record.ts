import { z } from 'zod';

import { checkLocation, locationFields } from '../core/locations.js';
import {
  backgroundCheckSchema,
  experienceSchema,
  referenceSchema,
  studySchema,
  VERIFICATION_STATUS,
} from './employee-history.js';
import { dateSchema, enumOf, text } from './employee-record-fields.js';
import { socialSecurityRecordSchema } from './employee-social-security.js';
import { hrRefSchema } from './selection.js';
import { personalPhoneSchema } from './self-service.js';

// Ficha del colaborador (B52). Cada sección se consulta y se guarda por separado, con su versión.
// Todas se guardan cifradas: llevan datos personales. Los datos de contacto son los mismos que el
// colaborador ve en Mi perfil. Los campos voluntarios nunca se exigen (Ley 1581 de 2012, art. 12).

export const RECORD_SECTIONS = {
  personal: 'Datos personales',
  studies: 'Estudios y cursos',
  experience: 'Experiencia',
  references: 'Referencias',
  social_security: 'Seguridad social',
} as const;
export type RecordSection = keyof typeof RECORD_SECTIONS;
export const recordSectionSchema = enumOf(RECORD_SECTIONS);

/** Pestañas de la ficha cuya consulta queda en la auditoría. */
export const RECORD_VIEWS = {
  summary: 'Ficha',
  ...RECORD_SECTIONS,
  contract: 'Contrato y otrosíes',
  health: 'Salud',
  documents: 'Documentos',
  access_log: 'Registro de consultas',
} as const;
export type RecordView = keyof typeof RECORD_VIEWS;

/** Lo que se abre con la consulta general de la ficha: el encabezado o una de estas pestañas. */
export const employeeDetailQuerySchema = z.strictObject({
  view: z.enum(['summary', 'contract', 'documents']).default('summary'),
});

/** Permiso para consultar cada sección; editar pide además `hr.employee.manage`. */
export const RECORD_SECTION_PERMISSIONS = {
  personal: 'hr.employee.read',
  studies: 'hr.employee.read',
  experience: 'hr.employee.read',
  references: 'hr.file.read',
  social_security: 'hr.employee.read',
} as const satisfies Record<RecordSection, string>;

// ---------------------------------------------------------------------------- Datos personales

/** Sexo como aparece en el documento de identidad. */
export const DOCUMENT_SEX = { F: 'Femenino', M: 'Masculino', X: 'No binario' } as const;
export const MARITAL_STATUS = {
  single: 'Soltero(a)',
  married: 'Casado(a)',
  common_law: 'Unión marital de hecho',
  separated: 'Separado(a)',
  divorced: 'Divorciado(a)',
  widowed: 'Viudo(a)',
} as const;
export const MILITARY_STATUS = {
  defined: 'Situación definida',
  in_process: 'En trámite',
  not_defined: 'Sin definir',
  not_required: 'No obligado(a)',
} as const;
export const EDUCATION_LEVELS = {
  primary: 'Primaria',
  secondary: 'Bachillerato',
  technical: 'Técnico',
  technologist: 'Tecnólogo',
  undergraduate: 'Pregrado',
  specialization: 'Especialización',
  masters: 'Maestría',
  doctorate: 'Doctorado',
} as const;
export const BENEFICIARY_RELATIONSHIPS = {
  spouse: 'Cónyuge o compañero(a) permanente',
  child: 'Hijo(a)',
  stepchild: 'Hijastro(a)',
  parent: 'Padre o madre',
  sibling: 'Hermano(a)',
  other: 'Otro familiar',
} as const;

export const beneficiarySchema = z.strictObject({
  name: text(2, 160),
  relationship: enumOf(BENEFICIARY_RELATIONSHIPS),
  id_type: text(1, 10),
  id_number: text(3, 20).regex(/^[A-Za-z0-9-]+$/u, 'Escriba el documento sin puntos ni espacios.'),
  birth_date: dateSchema,
});

export const personalRecordSchema = z
  .strictObject({
    id_issued_on: dateSchema,
    id_issued_at: text(2, 120),
    birth_date: dateSchema,
    sex: enumOf(DOCUMENT_SEX),
    nationality: text(3, 60),
    address: text(3, 240),
    ...locationFields,
    municipality_code: z
      .string()
      .regex(/^\d{5}$/u, 'Elija el municipio de la lista')
      .describe('Código DANE del municipio de residencia'),
    personal_phone: personalPhoneSchema,
    personal_email: z.email().max(254).nullable().default(null),
    emergency_contact: z
      .strictObject({ name: text(2, 120), phone: personalPhoneSchema })
      .nullable()
      .default(null),
    education_level: enumOf(EDUCATION_LEVELS).nullable().default(null),
    marital_status: enumOf(MARITAL_STATUS).nullable().default(null),
    military_status: enumOf(MILITARY_STATUS).nullable().default(null),
    beneficiaries: z.array(beneficiarySchema).max(20).default([]),
  })
  .superRefine(checkLocation)
  .superRefine((value, context) => {
    if (value.id_issued_on >= value.birth_date) return;
    const message = 'La expedición del documento no puede ser anterior al nacimiento.';
    context.addIssue({ code: 'custom', path: ['id_issued_on'], message });
  });

// ------------------------------------------------------------------------- Guardar y consultar

export const saveRecordSectionSchema = z.discriminatedUnion('section', [
  z.strictObject({ section: z.literal('personal'), data: personalRecordSchema }),
  z.strictObject({ section: z.literal('studies'), data: z.array(studySchema).max(50) }),
  z.strictObject({ section: z.literal('experience'), data: z.array(experienceSchema).max(50) }),
  z.strictObject({
    section: z.literal('references'),
    data: z.strictObject({
      references: z.array(referenceSchema).max(20),
      background: z.array(backgroundCheckSchema).max(30),
    }),
  }),
  z.strictObject({ section: z.literal('social_security'), data: socialSecurityRecordSchema }),
]);

const verificationFields = {
  verification: enumOf(VERIFICATION_STATUS),
  verified_by: hrRefSchema.nullable(),
  verified_on: dateSchema.nullable(),
};
const checkedBy = { checked_by: hrRefSchema.nullable() };

/** Versión 0: la sección todavía no se ha guardado. */
const sectionVersion = z.number().int().nonnegative();

const identitySchema = z.object({
  id_type: z.string().nullable(),
  id_type_label: z.string().nullable(),
  id_number: z.string().nullable(),
  first_name: z.string().nullable(),
  last_name: z.string().nullable(),
});

export const recordSectionResponseSchema = z.discriminatedUnion('section', [
  z.object({
    section: z.literal('personal'),
    version: sectionVersion,
    identity: identitySchema,
    place: z.string().nullable().describe('Municipio y departamento de residencia'),
    data: z.object(personalRecordSchema.shape).partial(),
    minors_hidden: z
      .boolean()
      .describe(
        'Hay beneficiarios menores de edad que esta persona no puede ver (Ley 1581, art. 7)',
      ),
  }),
  z.object({
    section: z.literal('studies'),
    version: sectionVersion,
    data: z.array(z.object({ ...studySchema.shape, ...verificationFields })),
  }),
  z.object({
    section: z.literal('experience'),
    version: sectionVersion,
    data: z.array(z.object({ ...experienceSchema.shape, ...verificationFields })),
    total_months: z.number().int().nonnegative().describe('Sin contar dos veces los cruces'),
  }),
  z.object({
    section: z.literal('references'),
    version: sectionVersion,
    data: z.object({
      references: z.array(z.object({ ...referenceSchema.shape, ...checkedBy })),
      background: z.array(z.object({ ...backgroundCheckSchema.shape, ...checkedBy })),
    }),
  }),
  z.object({
    section: z.literal('social_security'),
    version: sectionVersion,
    data: socialSecurityRecordSchema.nullable(),
    risk_problem: z.string().nullable().describe('Por qué la ARL impide vincular; null si cumple'),
  }),
]);

export const saveRecordSchema = z.strictObject({ change: saveRecordSectionSchema });
export const recordResponseSchema = z.object({ record: recordSectionResponseSchema });

export const verifyRecordItemSchema = z.strictObject({ verified: z.boolean() });

export type PersonalRecord = z.infer<typeof personalRecordSchema>;
export type Beneficiary = z.infer<typeof beneficiarySchema>;
export type SaveRecordSection = z.infer<typeof saveRecordSectionSchema>;
export type RecordSectionResponse = z.infer<typeof recordSectionResponseSchema>;
