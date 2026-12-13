import { z } from 'zod';

import { siteRefSchema, siteVersionSchema } from './common.js';

// Datos de la empresa en el sitio público (vitrina inmersiva, E4, 12/2026): teléfono, WhatsApp,
// correo, horario y redes sociales, editables desde la plataforma. La razón social y el NIT vienen
// de la empresa y la dirección de su sede principal: aquí solo se leen. Un dato vacío no se muestra.

export const SITE_SOCIAL_NETWORKS = {
  facebook: { label: 'Facebook', hosts: ['facebook.com', 'fb.com'] },
  instagram: { label: 'Instagram', hosts: ['instagram.com'] },
  x: { label: 'X', hosts: ['x.com', 'twitter.com'] },
  linkedin: { label: 'LinkedIn', hosts: ['linkedin.com'] },
  youtube: { label: 'YouTube', hosts: ['youtube.com', 'youtu.be'] },
  tiktok: { label: 'TikTok', hosts: ['tiktok.com'] },
} as const;
export type SiteSocialNetwork = keyof typeof SITE_SOCIAL_NETWORKS;

/** Texto opcional: vacío o solo espacios se guarda como null. */
function optionalText(max: number) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(max).nullable(),
  );
}

/** Teléfono para mostrar: dígitos, espacios, guiones, paréntesis y un + inicial. */
const phoneSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string()
    .trim()
    .max(40)
    .regex(/^\+?[0-9][0-9 ()-]{5,38}$/u, 'Escriba solo números, espacios, guiones o un + inicial.')
    .nullable(),
);

function hostMatches(url: string, hosts: readonly string[]): boolean {
  const host = new URL(url).hostname.toLowerCase();
  return hosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/** Dirección del perfil en la red: https y del dominio de esa red. */
function socialUrlSchema(network: SiteSocialNetwork) {
  const { label, hosts } = SITE_SOCIAL_NETWORKS[network];
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z
      .url({ protocol: /^https$/u, error: 'Escriba la dirección completa, con https://.' })
      .max(300)
      .refine((url) => hostMatches(url, hosts), `La dirección debe ser de ${label}.`)
      .nullable(),
  );
}

const socialShape = {
  facebook: socialUrlSchema('facebook'),
  instagram: socialUrlSchema('instagram'),
  x: socialUrlSchema('x'),
  linkedin: socialUrlSchema('linkedin'),
  youtube: socialUrlSchema('youtube'),
  tiktok: socialUrlSchema('tiktok'),
};

export const saveSiteProfileSchema = z.strictObject({
  phone: phoneSchema.describe('Teléfono de atención'),
  whatsapp: phoneSchema.describe('Número de WhatsApp, con indicativo'),
  email: z
    .preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z.email('Escriba un correo válido.').max(200).nullable(),
    )
    .describe('Correo comercial'),
  hours: optionalText(160).describe('Horario de atención'),
  social: z.strictObject(socialShape),
});

const socialViewSchema = z.object({
  facebook: z.string().nullable(),
  instagram: z.string().nullable(),
  x: z.string().nullable(),
  linkedin: z.string().nullable(),
  youtube: z.string().nullable(),
  tiktok: z.string().nullable(),
});

/** Lo que ve el visitante: lo vacío llega como null y no se muestra. */
export const publicSiteProfileSchema = z.object({
  legal_name: z.string().nullable(),
  tax_id: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  email: z.string().nullable(),
  hours: z.string().nullable(),
  social: socialViewSchema,
});

/** Lo que ve quien administra el sitio: lo editable y lo que viene de la empresa. */
export const siteProfileSchema = publicSiteProfileSchema.extend({
  updated_by: siteRefSchema.nullable(),
  version: siteVersionSchema.nullable().describe('null mientras no se ha guardado nunca'),
});

export type SaveSiteProfile = z.infer<typeof saveSiteProfileSchema>;
export type PublicSiteProfile = z.infer<typeof publicSiteProfileSchema>;
export type SiteProfile = z.infer<typeof siteProfileSchema>;
