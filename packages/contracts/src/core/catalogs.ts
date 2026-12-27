import { z } from 'zod';

import { recordNameSchema } from './org.js';

// Catálogos administrables (M00, B12): listas que usan los formularios, como los tipos de
// documento de identidad. Las listas las define el sistema; la empresa administra sus opciones.

const versionField = z.number().int().positive();

/** Datos de la entidad que nombra una opción, como el NIT y el régimen de una EPS. */
export const catalogItemDetailsSchema = z.object({
  nit: z.string().optional(),
  official_code: z.string().optional().describe('Código que le da la entidad que la vigila'),
  regime: z.string().optional().describe('Régimen, departamento u otra clasificación'),
  note: z.string().optional().describe('Medida u observación de la fuente'),
});

export const catalogItemSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  label: z.string(),
  sort_order: z.number().int(),
  is_active: z.boolean(),
  details: catalogItemDetailsSchema.nullable().default(null),
  version: versionField,
});

export const catalogSummarySchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  item_count: z.number().int(),
  source: z.string().nullable().default(null).describe('Entidad que publica la lista'),
  source_date: z.iso.date().nullable().default(null).describe('Fecha de corte de la lista'),
});

export const catalogListResponseSchema = z.object({ data: z.array(catalogSummarySchema) });

export const catalogDetailResponseSchema = catalogSummarySchema.extend({
  items: z.array(catalogItemSchema).describe('Opciones, en el orden en que se muestran'),
});

const detailText = z.string().trim().max(120).optional();

/** Lo que se escribe a mano de una entidad; un dato vacío no se guarda. */
const detailsInputSchema = z
  .strictObject({
    nit: z
      .union([
        z.literal(''),
        z
          .string()
          .trim()
          .regex(/^\d{5,15}(-\d)?$/, 'Escriba el NIT sin puntos'),
      ])
      .optional(),
    official_code: detailText,
    regime: detailText,
    note: z.string().trim().max(300).optional(),
  })
  .optional()
  .describe('Datos de la entidad; si no se envían, no cambian');

export const createCatalogItemRequestSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, 'Use mayúsculas, números, guiones; máximo 20'),
  label: recordNameSchema,
  sort_order: z.number().int().min(0).max(9999).default(0),
  details: detailsInputSchema,
});

export const updateCatalogItemRequestSchema = z.strictObject({
  label: recordNameSchema,
  sort_order: z.number().int().min(0).max(9999),
  is_active: z.boolean(),
  details: detailsInputSchema,
});

export type CatalogItemDetails = z.infer<typeof catalogItemDetailsSchema>;
export type CatalogItem = z.infer<typeof catalogItemSchema>;
export type CatalogSummary = z.infer<typeof catalogSummarySchema>;
export type CatalogListResponse = z.infer<typeof catalogListResponseSchema>;
export type CatalogDetailResponse = z.infer<typeof catalogDetailResponseSchema>;
export type CreateCatalogItemRequest = z.infer<typeof createCatalogItemRequestSchema>;
export type UpdateCatalogItemRequest = z.infer<typeof updateCatalogItemRequestSchema>;
