import { z } from 'zod';

import { committeeSchema, ownComplaintSchema } from './committees.js';
import { hazardSchema } from './hazards.js';
import { ownReportSchema } from './incidents.js';
import { checklistItemSchema, inspectionSchema } from './inspections.js';
import { medicalExamSchema } from './medical.js';
import { ppeDeliverySchema, ppeStatusSchema } from './ppe.js';

// Lo de SST que cada colaborador ve en «Mi espacio» (B37): sus reportes y quejas con el estado, los
// elementos de protección por confirmar, la autoinspección del puesto en casa por responder y los
// comités a los que pertenece. Su concepto de aptitud se consulta aparte: la consulta queda en la
// auditoría (decisión 7). Desde el B51 (E7, decisión 60) también ve el EPP que necesita por sus
// cargos con su estado y los peligros de sus cargos en su sede.

export const pendingHomeInspectionSchema = inspectionSchema.extend({
  checklist: z.array(checklistItemSchema),
});

/** Una acción de una investigación que le corresponde a la persona. */
export const myInvestigationActionSchema = z.object({
  id: z.uuid(),
  incident_code: z.string(),
  description: z.string(),
  due_on: z.iso.date(),
  version: z.number().int().positive(),
});

export const mySstSchema = z.object({
  is_employee: z.boolean(),
  reports: z.array(ownReportSchema),
  complaints: z.array(ownComplaintSchema),
  ppe: z.array(ppeDeliverySchema),
  position_ppe: z.array(ppeStatusSchema),
  risks: z.array(hazardSchema),
  home_inspections: z.array(pendingHomeInspectionSchema),
  actions: z.array(myInvestigationActionSchema),
  committees: z.array(committeeSchema),
});

export const myMedicalExamsSchema = z.object({ data: z.array(medicalExamSchema) });

export type PendingHomeInspection = z.infer<typeof pendingHomeInspectionSchema>;
export type MyInvestigationAction = z.infer<typeof myInvestigationActionSchema>;
export type MySst = z.infer<typeof mySstSchema>;
export type MyMedicalExams = z.infer<typeof myMedicalExamsSchema>;
