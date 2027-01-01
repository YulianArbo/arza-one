import { z } from 'zod';

import {
  trainingCommonFields,
  trainingProgressFields,
  trainingSourceSchema,
} from './internal-trainings.js';

// «Mis capacitaciones» (B53): lo que ve la persona que las recibe, solo con su propio avance.

export const ownInternalTrainingSchema = z.object({
  ...trainingCommonFields,
  ...trainingProgressFields,
  source: trainingSourceSchema,
  overdue: z.boolean(),
  attended: z.boolean().nullable(),
  quiz_ready: z.boolean().describe('Ya abrió todo el material o asistió a la sesión'),
});
export const ownInternalTrainingListResponseSchema = z.object({
  data: z.array(ownInternalTrainingSchema),
});

export const ownInternalTrainingDetailSchema = ownInternalTrainingSchema.extend({
  materials: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      kind: z.enum(['file', 'link']),
      mime_type: z.string().nullable(),
      opened: z.boolean(),
    }),
  ),
});

export const openedMaterialResponseSchema = z.object({
  url: z.string().describe('Enlace de cinco minutos del archivo, o la página externa'),
  expires_at: z.iso.datetime().nullable().describe('null si es una página externa'),
});

export type OwnInternalTraining = z.infer<typeof ownInternalTrainingSchema>;
export type OwnInternalTrainingDetail = z.infer<typeof ownInternalTrainingDetailSchema>;
export type OpenedMaterial = z.infer<typeof openedMaterialResponseSchema>;
