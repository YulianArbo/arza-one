import { z } from 'zod';

import { listLimitSchema } from '../crm/common.js';
import { contractAmendmentKindSchema, contractAmendmentStatusSchema } from './amendments.js';
import { contractTypeSchema } from './contract-dates.js';
import { employmentContractStatusSchema } from './employees.js';
import { hrRefSchema } from './selection.js';

// Contratos laborales en Contratos (B52, etapa 4): la lista con sus prórrogas y otrosíes, solo para
// Talento Humano y la Dirección. No muestra salarios; el detalle se abre en la ficha.

export const laborContractListQuerySchema = z.strictObject({
  q: z.string().trim().min(2).max(120).optional().describe('Nombre del colaborador o código'),
  type: contractTypeSchema.optional(),
  status: employmentContractStatusSchema.optional(),
  limit: listLimitSchema,
  cursor: z.uuid().optional(),
});

export const laborContractSchema = z.object({
  id: z.uuid(),
  record_code: z.string().nullable(),
  employee: hrRefSchema,
  position: z.string(),
  type: contractTypeSchema,
  starts_on: z.iso.date(),
  ends_on: z.iso.date().nullable(),
  status: employmentContractStatusSchema,
  amendments: z.array(
    z.object({
      id: z.uuid(),
      code: z.string(),
      kind: contractAmendmentKindSchema,
      status: contractAmendmentStatusSchema,
    }),
  ),
});

export const laborContractListResponseSchema = z.object({
  data: z.array(laborContractSchema),
  next_cursor: z.uuid().nullable(),
});

export type LaborContractListQuery = z.infer<typeof laborContractListQuerySchema>;
export type LaborContract = z.infer<typeof laborContractSchema>;
export type LaborContractListResponse = z.infer<typeof laborContractListResponseSchema>;
