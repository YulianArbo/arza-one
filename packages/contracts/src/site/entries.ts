import { z } from 'zod';

import {
  siteBodySchema,
  siteDateTimeSchema,
  siteEnumOf,
  siteIdSchema,
  siteRefSchema,
  siteVersionSchema,
} from './common.js';

// Proyectos, noticias (B49, E6) y preguntas frecuentes (E7) del sitio público: borrador → en revisión → aprobado → publicado →
// retirado. Nadie aprueba lo que redactó. Un proyecto de un cliente no se aprueba sin su
// autorización, y una publicación programada no se ve antes de su fecha.

export const ENTRY_KINDS = {
  project: 'Proyecto',
  news: 'Noticia',
  faq: 'Pregunta frecuente',
} as const;
export type EntryKind = keyof typeof ENTRY_KINDS;
export const entryKindSchema = siteEnumOf(ENTRY_KINDS).describe('Clase de contenido');

/** Clase de cada noticia; los demás contenidos no la llevan (decisión 4). */
export const NEWS_CATEGORIES = {
  update: 'Novedad',
  event: 'Evento',
  offer: 'Oferta',
  publication: 'Publicación',
} as const;
export type NewsCategory = keyof typeof NEWS_CATEGORIES;
export const newsCategorySchema = siteEnumOf(NEWS_CATEGORIES).describe('Clase de noticia');

export const ENTRY_STATUSES = {
  draft: 'Borrador',
  in_review: 'En revisión',
  approved: 'Aprobado',
  published: 'Publicado',
  withdrawn: 'Retirado',
} as const;
export type EntryStatus = keyof typeof ENTRY_STATUSES;
export const entryStatusSchema = siteEnumOf(ENTRY_STATUSES).describe('Estado del contenido');

/** Pasos de quien redacta y pasos de quien aprueba: cada grupo exige su permiso. */
export const ENTRY_EDITOR_STEPS = {
  submit: 'Enviar a revisión',
  reopen: 'Volver a borrador',
} as const;
export const ENTRY_REVIEW_STEPS = {
  approve: 'Aprobar',
  reject: 'Devolver',
  withdraw: 'Retirar',
} as const;
export type EntryEditorStep = keyof typeof ENTRY_EDITOR_STEPS;
export type EntryReviewStep = keyof typeof ENTRY_REVIEW_STEPS;
export const entryEditorStepSchema = z.strictObject({ step: siteEnumOf(ENTRY_EDITOR_STEPS) });
export const entryReviewStepSchema = z.strictObject({ step: siteEnumOf(ENTRY_REVIEW_STEPS) });

/** Sin fecha se publica ya; con una fecha futura, el sitio lo muestra desde ese momento. */
export const publishEntrySchema = z.strictObject({
  publish_at: siteDateTimeSchema.nullable().default(null),
});

export const entrySlugSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/u,
    'Use minúsculas, números y guiones, sin tildes ni espacios.',
  )
  .describe('Dirección dentro de la sección del sitio');

/** El cliente dueño del proyecto y su autorización para mostrarlo (decisión 3). */
const clientAuthorizationFields = {
  client_party_id: siteIdSchema.nullable().default(null),
  client_authorized_on: z.iso.date().nullable().default(null).describe('Fecha de la autorización'),
  client_authorization_file_id: siteIdSchema
    .nullable()
    .default(null)
    .describe('Autorización firmada por el cliente'),
};

export const saveEntrySchema = z
  .strictObject({
    kind: entryKindSchema,
    slug: entrySlugSchema,
    title: z.string().trim().min(5).max(120),
    summary: z.string().trim().min(10).max(300),
    body: siteBodySchema,
    category: newsCategorySchema.nullable().default(null),
    sort_order: z.number().int().min(0).max(999).default(100).describe('El menor va primero'),
    image_file_id: siteIdSchema.nullable().default(null),
    image_alt: z.string().trim().min(5).max(200).nullable().default(null),
    ...clientAuthorizationFields,
  })
  .refine((entry) => (entry.kind === 'news') === (entry.category !== null), {
    path: ['category'],
    message: 'Elija la clase de noticia.',
  })
  .refine((entry) => entry.image_file_id === null || entry.image_alt !== null, {
    path: ['image_alt'],
    message: 'Describa la imagen para quien no puede verla.',
  })
  .refine((entry) => entry.kind === 'project' || entry.client_party_id === null, {
    path: ['client_party_id'],
    message: 'Solo los proyectos llevan cliente.',
  });

export const entrySchema = z.object({
  id: siteIdSchema,
  kind: entryKindSchema,
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  body: z.string(),
  category: newsCategorySchema.nullable(),
  sort_order: z.number().int(),
  image_file_id: siteIdSchema.nullable(),
  image_alt: z.string().nullable(),
  client: siteRefSchema.nullable(),
  client_authorized_on: z.iso.date().nullable(),
  client_authorization_file_id: siteIdSchema.nullable(),
  status: entryStatusSchema,
  drafted_by: siteRefSchema.nullable(),
  approved_by: siteRefSchema.nullable(),
  published_at: siteDateTimeSchema.nullable().describe('Desde cuándo se ve en el sitio'),
  version: siteVersionSchema,
});
export const entryListResponseSchema = z.object({ data: z.array(entrySchema) });
export const entryQuerySchema = z.strictObject({ kind: entryKindSchema });

/** Lo que ve cualquier visitante: solo lo publicado cuya fecha ya llegó. */
export const publicEntrySummarySchema = z.object({
  id: siteIdSchema,
  kind: entryKindSchema,
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  category: newsCategorySchema.nullable(),
  image_alt: z.string().nullable().describe('Vacío si no tiene imagen'),
  published_at: siteDateTimeSchema,
});
export const publicEntrySchema = publicEntrySummarySchema.extend({ body: z.string() });
export const publicEntryListResponseSchema = z.object({ data: z.array(publicEntrySummarySchema) });
export const publicEntryQuerySchema = z.strictObject({
  kind: entryKindSchema,
  limit: z.coerce.number().int().min(1).max(60).default(60),
});

export type SaveEntry = z.infer<typeof saveEntrySchema>;
export type Entry = z.infer<typeof entrySchema>;
export type EntryListResponse = z.infer<typeof entryListResponseSchema>;
export type PublishEntry = z.infer<typeof publishEntrySchema>;
export type PublicEntry = z.infer<typeof publicEntrySchema>;
export type PublicEntrySummary = z.infer<typeof publicEntrySummarySchema>;
export type PublicEntryQuery = z.infer<typeof publicEntryQuerySchema>;
export type PublicEntryListResponse = z.infer<typeof publicEntryListResponseSchema>;
