import { z } from 'zod';

import { sstDateSchema } from './common.js';
import { hazardSchema } from './hazards.js';
import { aptitudeConceptSchema, examKindSchema } from './medical.js';
import { ppeStatusSchema } from './ppe.js';

// Resumen de SST en la ficha del colaborador (B51, E7.2, decisión 62). Lo ve quien tiene
// `sst.read`: los riesgos de sus cargos en su sede, el estado del EPP, la inducción de SST y la
// próxima evaluación médica. El concepto de aptitud y las restricciones solo salen con
// `sst.medical.read`, y esa consulta queda en la auditoría. Nunca incluye incidentes ni quejas.

/** La tarea «Inducción en seguridad y salud en el trabajo» de la ficha. */
export const sstInductionSchema = z.object({
  due_on: sstDateSchema,
  done_on: sstDateSchema.nullable(),
  has_support: z.boolean(),
});

export const sstMedicalStatusSchema = z.object({
  kind: examKindSchema,
  provider: z.string().describe('IPS que hizo la evaluación'),
  last_exam_on: sstDateSchema,
  next_due_on: sstDateSchema.nullable(),
  due_soon: z.boolean().describe('La próxima evaluación vence en 30 días o menos'),
  /** Solo con `sst.medical.read`; null para los demás. */
  concept: aptitudeConceptSchema.nullable(),
  restrictions: z.string().nullable(),
});

export const sstEmployeeSummarySchema = z.object({
  risks: z.array(hazardSchema),
  ppe: z.array(ppeStatusSchema),
  /** null si la ficha no tiene la tarea (por ejemplo, una ficha anterior al B35). */
  induction: sstInductionSchema.nullable(),
  /** null si aún no hay evaluaciones médicas registradas. */
  medical: sstMedicalStatusSchema.nullable(),
});

export type SstInduction = z.infer<typeof sstInductionSchema>;
export type SstMedicalStatus = z.infer<typeof sstMedicalStatusSchema>;
export type SstEmployeeSummary = z.infer<typeof sstEmployeeSummarySchema>;
