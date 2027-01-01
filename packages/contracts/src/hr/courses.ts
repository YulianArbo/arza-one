import { z } from 'zod';

import { moneySchema } from '../finance/money.js';

import { hrRefSchema } from './selection.js';
import { seatsSchema, wellbeingUrlSchema } from './wellbeing.js';

// Cursos de entidades aliadas (B53, paso 3). La entidad es un tercero ya registrado. ARZA ONE no le
// envía datos de nadie: si la inscripción es en la entidad, la persona va a su sitio y vuelve a
// decir que se inscribió. El certificado solo lo ven esa persona y Talento humano.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);
const versionSchema = z.number().int().positive();

// Entidades ------------------------------------------------------------------------------------

export const TRAINING_PARTNER_STATUS = {
  talking: 'En conversación',
  in_force: 'Convenio vigente',
  expired: 'Convenio vencido',
} as const;
export type TrainingPartnerStatus = keyof typeof TRAINING_PARTNER_STATUS;

const agreementFields = {
  /** «Vencido» no se escoge: lo dice la fecha final. */
  status: z.enum(['talking', 'in_force']),
  agreement_file_id: idSchema.nullable().default(null).describe('PDF del convenio ya revisado'),
  agreement_ends_on: dateSchema.nullable().default(null),
};

function hasAgreement(input: {
  readonly status: string;
  readonly agreement_file_id: string | null;
  readonly agreement_ends_on: string | null;
}): boolean {
  if (input.status !== 'in_force') return true;
  return input.agreement_file_id !== null && input.agreement_ends_on !== null;
}

const AGREEMENT_REQUIRED = {
  path: ['agreement_file_id'],
  message: 'Un convenio vigente lleva su PDF y su fecha final.',
};

export const createTrainingPartnerSchema = z
  .strictObject({ party_id: idSchema.describe('Tercero ya registrado'), ...agreementFields })
  .refine(hasAgreement, AGREEMENT_REQUIRED);

export const updateTrainingPartnerSchema = z
  .strictObject(agreementFields)
  .refine(hasAgreement, AGREEMENT_REQUIRED);

export const trainingPartnerSchema = z.object({
  id: idSchema,
  party: hrRefSchema,
  status: z.enum(['talking', 'in_force', 'expired']),
  agreement_file_id: idSchema.nullable(),
  agreement_ends_on: dateSchema.nullable(),
  version: versionSchema,
});
export const trainingPartnerListResponseSchema = z.object({
  data: z.array(trainingPartnerSchema),
});

// Cursos ---------------------------------------------------------------------------------------

export const COURSE_MODALITIES = {
  virtual: 'Virtual',
  in_person: 'Presencial',
  blended: 'Mixta',
} as const;

/** Dónde se inscribe la persona: aquí, y confirma Talento humano, o en el sitio de la entidad. */
export const COURSE_ENROLLMENT_MODES = {
  platform: 'En ARZA ONE',
  partner: 'En el sitio de la entidad',
} as const;

export const COURSE_STATUS = { open: 'Abierto', closed: 'Cerrado' } as const;

const courseFields = {
  title: textSchema(3, 150),
  description: textSchema(3, 2000),
  modality: z.enum(['virtual', 'in_person', 'blended']),
  hours: z.number().int('Escriba las horas con un número entero.').min(1).max(2000),
  starts_on: dateSchema.nullable().default(null),
  ends_on: dateSchema.nullable().default(null),
  enroll_until: dateSchema.nullable().default(null).describe('Último día para inscribirse'),
  schedule: textSchema(3, 200).describe('Días y horas, como «martes de 5 a 7 p. m.»'),
  within_working_hours: z.boolean().default(false),
  cost: moneySchema.describe('Lo que paga el colaborador, en pesos; 0 si es gratis'),
  gives_certificate: z.boolean(),
  under_agreement: z.boolean().default(false).describe('«En convenio»; exige convenio vigente'),
  enrollment_mode: z.enum(['platform', 'partner']),
  link_url: wellbeingUrlSchema.nullable().default(null).describe('Sitio de la entidad'),
  seats: seatsSchema,
};

export const createCourseOfferSchema = z
  .strictObject({ partner_id: idSchema, ...courseFields })
  .refine(({ starts_on: start, ends_on: end }) => start === null || end === null || end >= start, {
    path: ['ends_on'],
    message: 'El curso termina el mismo día o después de empezar.',
  })
  .refine((input) => input.enrollment_mode === 'platform' || input.link_url !== null, {
    path: ['link_url'],
    message: 'Escriba el enlace del sitio de la entidad.',
  });

const courseViewFields = {
  ...courseFields,
  id: idSchema,
  partner: hrRefSchema,
  starts_on: dateSchema.nullable(),
  ends_on: dateSchema.nullable(),
  enroll_until: dateSchema.nullable(),
  within_working_hours: z.boolean(),
  under_agreement: z.boolean().describe('Falso si el convenio ya venció'),
  link_url: z.string().nullable(),
  seats: z.number().int().nullable(),
};

export const COURSE_ENROLLMENT_STATUS = {
  requested: 'Solicitada',
  enrolled: 'Inscrita',
  certificate_review: 'Certificado por revisar',
  completed: 'Terminada',
  rejected: 'Rechazada',
  cancelled: 'Cancelada',
} as const;
export type CourseEnrollmentStatus = keyof typeof COURSE_ENROLLMENT_STATUS;
export const courseEnrollmentStatusSchema = z.enum(
  Object.keys(COURSE_ENROLLMENT_STATUS) as CourseEnrollmentStatus[],
);

/** Lo que ve el colaborador en la oferta. */
export const openCourseSchema = z.object({
  ...courseViewFields,
  seats_left: z.number().int().nonnegative().nullable().describe('null si no hay límite'),
  enrollment_status: courseEnrollmentStatusSchema
    .nullable()
    .describe('Su inscripción en curso o terminada'),
});
export const openCourseListResponseSchema = z.object({ data: z.array(openCourseSchema) });

export const courseOfferSchema = z.object({
  ...courseViewFields,
  status: z.enum(['open', 'closed']),
  taken_seats: z.number().int().nonnegative(),
  version: versionSchema,
});
export const courseOfferListResponseSchema = z.object({ data: z.array(courseOfferSchema) });

// Inscripciones --------------------------------------------------------------------------------

export const attachCertificateSchema = z.strictObject({
  file_id: z.uuid('Adjunte su certificado.'),
});

export const enrollmentReasonSchema = z.strictObject({
  reason: textSchema(3, 500).describe('Sin datos de salud ni de clientes'),
});

export const ownEnrollmentSchema = z.object({
  id: idSchema,
  course: hrRefSchema.describe('Curso y su nombre'),
  partner: z.string(),
  status: courseEnrollmentStatusSchema,
  reason: z.string().nullable().describe('Por qué se rechazó o se devolvió el certificado'),
  gives_certificate: z.boolean(),
  has_certificate: z.boolean(),
  requested_at: z.iso.datetime(),
  version: versionSchema,
});
export const ownEnrollmentListResponseSchema = z.object({ data: z.array(ownEnrollmentSchema) });

export const courseEnrollmentSchema = ownEnrollmentSchema.extend({
  employee: hrRefSchema,
  within_working_hours: z.boolean().describe('Recuerda confirmar antes con el jefe inmediato'),
});
export const courseEnrollmentListResponseSchema = z.object({
  data: z.array(courseEnrollmentSchema),
});

export type CreateTrainingPartner = z.infer<typeof createTrainingPartnerSchema>;
export type UpdateTrainingPartner = z.infer<typeof updateTrainingPartnerSchema>;
export type TrainingPartner = z.infer<typeof trainingPartnerSchema>;
export type CreateCourseOffer = z.infer<typeof createCourseOfferSchema>;
export type OpenCourse = z.infer<typeof openCourseSchema>;
export type CourseOffer = z.infer<typeof courseOfferSchema>;
export type OwnEnrollment = z.infer<typeof ownEnrollmentSchema>;
export type CourseEnrollment = z.infer<typeof courseEnrollmentSchema>;
