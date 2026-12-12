import { z } from 'zod';

import { signatureLinkTokenSchema } from '../contract/public-signatures.js';

// Certificados laborales FT-GTH-096 (B36 y B51, E5.1). El colaborador activo los pide y Talento
// Humano los revisa; Talento Humano también los expide sin solicitud, al personal activo y al
// retirado. Al retirado, cuya cuenta ya no entra, le llega un enlace a su correo personal que vale
// 30 días (decisión 34).

export const CERTIFICATE_LINK_DAYS = 30;

export const CERTIFICATE_ORIGINS = {
  request: 'Solicitud del colaborador',
  direct: 'Expedición directa',
  offboarding: 'Retiro',
} as const;
export type CertificateOrigin = keyof typeof CERTIFICATE_ORIGINS;
export const certificateOriginSchema = z.enum(['request', 'direct', 'offboarding']);

export const CERTIFICATE_DELIVERIES = {
  account: 'En ARZA ONE',
  email: 'Por correo personal',
} as const;
export type CertificateDelivery = keyof typeof CERTIFICATE_DELIVERIES;
export const certificateDeliverySchema = z.enum(['account', 'email']);

/** Con o sin salario: el formulario no tiene un valor por defecto. */
const certificateKindSchema = z.boolean({ error: 'Escoja el tipo de certificado.' });

export const employmentCertificateRequestSchema = z.strictObject({
  include_salary: certificateKindSchema,
});
export const employmentCertificateDecisionSchema = z.strictObject({
  decision: z.enum(['issue', 'reject']),
});

/** Expedición directa por Talento Humano, sin solicitud (decisión 33). */
export const issueEmploymentCertificateSchema = z.strictObject({
  include_salary: certificateKindSchema,
  addressee: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .nullable()
    .default(null)
    .describe('A quién va dirigido; vacío es «A quien interese»'),
});

export const employmentCertificateSchema = z.strictObject({
  id: z.uuid(),
  include_salary: z.boolean(),
  status: z.enum(['requested', 'issued', 'rejected']),
  pdf_status: z.enum(['pending', 'ready', 'failed']).nullable(),
  code: z.string().nullable(),
  origin: certificateOriginSchema,
  addressee: z.string().nullable(),
  /** Expedido con el texto en pasado: la persona ya se retiró. */
  past: z.boolean(),
  delivery: certificateDeliverySchema,
  mailed_at: z.iso.datetime().nullable(),
  created_at: z.iso.datetime(),
  version: z.int().positive(),
});
export const employmentCertificateListSchema = z.strictObject({
  data: z.array(employmentCertificateSchema),
});

/** La página pública del enlace del correo: la llave va en el cuerpo, nunca en la dirección. */
export const publicCertificateRequestSchema = z.strictObject({ token: signatureLinkTokenSchema });
export const publicCertificateSchema = z.strictObject({
  code: z.string(),
  company: z.strictObject({ name: z.string(), tax_id: z.string() }),
  expires_at: z.iso.datetime(),
});

export type EmploymentCertificate = z.infer<typeof employmentCertificateSchema>;
export type EmploymentCertificateList = z.infer<typeof employmentCertificateListSchema>;
export type IssueEmploymentCertificate = z.infer<typeof issueEmploymentCertificateSchema>;
export type PublicCertificate = z.infer<typeof publicCertificateSchema>;
