import { z } from 'zod';

import { sstDateSchema, sstIdSchema, sstOptionalText, sstRefSchema } from './common.js';

// Entrega de elementos de protección personal (B37, decisión 12; FT-SST-001). Los elementos vienen
// de un catálogo editable; SST registra la entrega y el colaborador confirma que la recibió desde
// «Mi espacio». Cada cargo tiene su lista de elementos con cantidad y periodo de renovación, y de
// ahí sale qué le falta a cada colaborador (B51, E7, decisiones 59 y 60).

export const PPE_CATALOG = 'sst_ppe_items';

export const ppeDeliverySchema = z.object({
  id: sstIdSchema,
  employee: sstRefSchema,
  item: z.string(),
  item_label: z.string(),
  quantity: z.number().int().positive(),
  delivered_on: sstDateSchema,
  delivered_by: sstRefSchema,
  note: z.string().nullable(),
  acknowledged_at: z.iso.datetime({ offset: true }).nullable(),
  version: z.number().int().positive(),
});
export const ppeDeliveryListResponseSchema = z.object({ data: z.array(ppeDeliverySchema) });

export const recordPpeDeliverySchema = z.strictObject({
  employee_id: sstIdSchema,
  item: z.string().trim().min(1).max(20).describe('Código del catálogo de elementos'),
  quantity: z.number().int().min(1).max(100).default(1),
  delivered_on: sstDateSchema,
  note: sstOptionalText(500),
});

export type PpeDelivery = z.infer<typeof ppeDeliverySchema>;
export type RecordPpeDelivery = z.infer<typeof recordPpeDeliverySchema>;

/** Un elemento que necesita un cargo: cuántos y cada cuántos meses se renueva. */
export const positionPpeSchema = z.object({
  id: sstIdSchema,
  position: sstRefSchema,
  item: z.string(),
  item_label: z.string(),
  quantity: z.number().int().positive(),
  /** Meses entre entregas; null si no se renueva. */
  renewal_months: z.number().int().positive().nullable(),
  version: z.number().int().positive(),
});
export const positionPpeListResponseSchema = z.object({ data: z.array(positionPpeSchema) });

const renewalMonths = z
  .number()
  .int('Escriba meses enteros.')
  .min(1, 'La renovación es de al menos un mes.')
  .max(60, 'La renovación es de máximo 60 meses.')
  .nullable()
  .default(null)
  .describe('Meses entre entregas; vacío si no se renueva');

export const addPositionPpeSchema = z.strictObject({
  position_id: sstIdSchema,
  item: z.string().trim().min(1).max(20).describe('Código del catálogo de elementos'),
  quantity: z.number().int().min(1).max(100).default(1),
  renewal_months: renewalMonths,
});

export const updatePositionPpeSchema = z.strictObject({
  quantity: z.number().int().min(1).max(100),
  renewal_months: renewalMonths,
});

export const PPE_STATES = {
  pending: 'Pendiente de entrega',
  renew: 'Por renovar',
  delivered: 'Entregado',
} as const;
export type PpeState = keyof typeof PPE_STATES;

/** Estado de un elemento que el colaborador necesita por sus cargos. */
export const ppeStatusSchema = z.object({
  item: z.string(),
  item_label: z.string(),
  quantity: z.number().int().positive(),
  renewal_months: z.number().int().positive().nullable(),
  last_delivered_on: sstDateSchema.nullable(),
  /** Fecha en que toca renovar; null si no se renueva o aún no se entrega. */
  renew_on: sstDateSchema.nullable(),
  state: z.enum(['pending', 'renew', 'delivered']),
});
export const ppeStatusListResponseSchema = z.object({ data: z.array(ppeStatusSchema) });

export type PositionPpe = z.infer<typeof positionPpeSchema>;
export type AddPositionPpe = z.infer<typeof addPositionPpeSchema>;
export type UpdatePositionPpe = z.infer<typeof updatePositionPpeSchema>;
export type PpeStatus = z.infer<typeof ppeStatusSchema>;
