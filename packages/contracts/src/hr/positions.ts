import { z } from 'zod';

import { moneySchema } from '../finance/money.js';
import { consentGrantSchema } from '../privacy/consents.js';
import {
  candidatePersonSchema,
  contractTypeSchema,
  hrRefSchema,
  needsEndDate,
  workModeSchema,
} from './selection.js';

// Ficha del personal que ya trabaja y cargos con historial (B51, etapa E1). La ficha manda sobre el
// cargo: la cuenta toma el cargo principal vigente y Usuarios solo lo muestra. Hay un solo cargo
// principal vigente; los adicionales no cambian quién es el jefe.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const reasonSchema = z.string().trim().min(3).max(500);

export const POSITION_ASSIGNMENT_KIND = {
  primary: 'Principal',
  additional: 'Adicional',
} as const;
export type PositionAssignmentKind = keyof typeof POSITION_ASSIGNMENT_KIND;
export const positionAssignmentKindSchema = z.enum(['primary', 'additional']);

/** Cuenta de la persona: una cuenta interna existente sin ficha, o una invitación nueva. */
export const employeeAccountSchema = z.discriminatedUnion('mode', [
  z.strictObject({
    mode: z.literal('link'),
    user_id: idSchema.describe('Cuenta interna existente, sin ficha de colaborador'),
  }),
  z.strictObject({
    mode: z.literal('invite'),
    work_email: z.email().max(160).describe('Correo de trabajo para la cuenta nueva'),
  }),
]);

/** Alta de la ficha de una persona que ya trabaja en la empresa (B51, decisión 2). */
export const registerEmployeeSchema = z
  .strictObject({
    person: candidatePersonSchema,
    consent: consentGrantSchema.describe('Autorización de tratamiento de datos del colaborador'),
    position_id: idSchema.describe('Cargo principal'),
    hire_date: dateSchema.describe('Fecha de ingreso a la empresa'),
    contract_type: contractTypeSchema,
    ends_on: dateSchema.nullable().default(null),
    work_mode: workModeSchema,
    salary_band: z
      .string()
      .trim()
      .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, 'Opción inválida')
      .describe('Código del catálogo «Bandas salariales»'),
    salary: moneySchema.describe('Salario mensual en pesos'),
    contract_file_id: idSchema
      .nullable()
      .default(null)
      .describe('PDF del contrato vigente, ya revisado por el antivirus (opcional)'),
    account: employeeAccountSchema,
  })
  .refine((input) => needsEndDate(input.contract_type) === (input.ends_on !== null), {
    path: ['ends_on'],
    message: 'Escriba la fecha de terminación solo si el contrato no es a término indefinido.',
  })
  .refine((input) => input.ends_on === null || input.ends_on > input.hire_date, {
    path: ['ends_on'],
    message: 'La terminación debe ser posterior al ingreso.',
  });

export const registerEmployeeResponseSchema = z.object({
  id: idSchema,
  user_id: idSchema,
  invited: z.boolean().describe('Se creó una cuenta nueva y se envió la invitación'),
});

/** Cuentas internas que pueden recibir una ficha: sin cargo administrado por Talento Humano. */
export const linkableAccountSchema = z.object({
  id: idSchema,
  name: z.string(),
  email: z.string(),
  account_number: z.string().nullable(),
  inactive: z.boolean().describe('Cuenta inactiva: al vincularla vuelve invitada y sin roles'),
});
export const linkableAccountListResponseSchema = z.object({
  data: z.array(linkableAccountSchema),
});

export const positionAssignmentSchema = z.object({
  id: idSchema,
  position: hrRefSchema,
  kind: positionAssignmentKindSchema,
  starts_on: dateSchema,
  ends_on: dateSchema.nullable(),
  reason: z.string(),
  end_reason: z.string().nullable(),
  current: z.boolean().describe('Vigente hoy'),
  version: z.number().int().positive(),
});

export const positionReviewSchema = z.object({
  id: idSchema,
  account_position: hrRefSchema.nullable().describe('Cargo que tenía la cuenta antes de migrar'),
  version: z.number().int().positive(),
});

export const positionHistoryResponseSchema = z.object({
  data: z.array(positionAssignmentSchema),
  /** Cargo por confirmar después de la migración; null si no hay nada pendiente. */
  review: positionReviewSchema.nullable(),
});

/** Asignar un cargo: el principal reemplaza al vigente desde la fecha indicada. */
export const assignPositionSchema = z.strictObject({
  position_id: idSchema,
  kind: positionAssignmentKindSchema,
  starts_on: dateSchema,
  reason: reasonSchema,
});

/** Terminar un cargo adicional. El principal solo cambia con otra asignación o con el retiro. */
export const endPositionSchema = z.strictObject({
  ends_on: dateSchema,
  reason: reasonSchema,
});

export const confirmPositionReviewSchema = z.strictObject({});

/** Fichas con el cargo por confirmar después de la migración: la lista de Talento Humano. */
export const pendingPositionReviewSchema = z.object({
  employee: hrRefSchema,
  position: hrRefSchema,
  account_position: hrRefSchema.nullable(),
});
export const pendingPositionReviewListResponseSchema = z.object({
  data: z.array(pendingPositionReviewSchema),
});

export type EmployeeAccount = z.infer<typeof employeeAccountSchema>;
export type RegisterEmployee = z.infer<typeof registerEmployeeSchema>;
export type RegisterEmployeeResponse = z.infer<typeof registerEmployeeResponseSchema>;
export type LinkableAccount = z.infer<typeof linkableAccountSchema>;
export type PositionAssignment = z.infer<typeof positionAssignmentSchema>;
export type PositionReview = z.infer<typeof positionReviewSchema>;
export type PositionHistory = z.infer<typeof positionHistoryResponseSchema>;
export type AssignPosition = z.infer<typeof assignPositionSchema>;
export type EndPosition = z.infer<typeof endPositionSchema>;
export type PendingPositionReview = z.infer<typeof pendingPositionReviewSchema>;
