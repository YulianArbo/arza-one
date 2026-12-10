import { z } from 'zod';

import { bankAccountTypeSchema } from '../party/party-records.js';

// Cambios de datos protegidos (B36, ampliado en B51, E5.2): el colaborador pide el cambio con el
// valor nuevo y su soporte en PDF; Talento Humano lo aprueba y el dato queda actualizado en
// Terceros. El cargo y el salario cambian por otrosí (decisión 38): ya no se piden aquí, pero las
// solicitudes abiertas de antes se siguen respondiendo.

const idSchema = z.uuid();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);
const codeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, 'Opción inválida');
const personName = textSchema(2, 80);

export const EMPLOYEE_CHANGE_FIELDS = {
  name: 'Nombre',
  identification: 'Identificación',
  bank_account: 'Cuenta bancaria',
  position: 'Cargo',
  salary: 'Salario',
} as const;

const changeFieldSchema = z.enum(['name', 'identification', 'bank_account', 'position', 'salary']);

/** Valor nuevo que se pide, según el dato. */
export const changeValueSchema = z.discriminatedUnion('field', [
  z.strictObject({ field: z.literal('name'), first_name: personName, last_name: personName }),
  z.strictObject({
    field: z.literal('identification'),
    id_type: codeSchema.describe('Código del catálogo «Tipos de documento de identidad»'),
    id_number: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,20}$/, 'Escriba solo letras y números, sin puntos ni guiones'),
  }),
  z.strictObject({
    field: z.literal('bank_account'),
    bank: codeSchema.describe('Código del catálogo «Bancos»'),
    account_type: bankAccountTypeSchema,
    account_number: z
      .string()
      .trim()
      .regex(/^\d{6,20}$/, 'Escriba solo los números de la cuenta, de 6 a 20'),
  }),
]);

export const requestEmployeeChangeSchema = z.strictObject({
  value: changeValueSchema,
  support_file_id: z.uuid({ error: 'Adjunte el soporte en PDF.' }),
  reason: textSchema(8, 800),
});

export const decideEmployeeChangeSchema = z.strictObject({
  decision: z.enum(['resolved', 'rejected']),
  response: textSchema(8, 800),
});

/** Valor pedido, mientras la solicitud está abierta; de la cuenta solo los cuatro últimos. */
export const requestedValueSchema = z.discriminatedUnion('field', [
  z.object({ field: z.literal('name'), first_name: z.string(), last_name: z.string() }),
  z.object({ field: z.literal('identification'), id_type: z.string(), id_number: z.string() }),
  z.object({
    field: z.literal('bank_account'),
    bank: z.string(),
    account_type: bankAccountTypeSchema,
    last4: z.string(),
  }),
]);

export const employeeChangeListSchema = z.object({
  data: z.array(
    z.object({
      id: idSchema,
      field: changeFieldSchema,
      status: z.enum(['requested', 'resolved', 'rejected']),
      reason: z.string(),
      response: z.string().nullable(),
      requested_value: requestedValueSchema.nullable(),
      has_support: z.boolean(),
      applied_at: z.iso.datetime().nullable(),
      created_at: z.iso.datetime(),
      version: z.number().int().positive(),
    }),
  ),
});

export type ChangeValue = z.infer<typeof changeValueSchema>;
export type RequestEmployeeChange = z.infer<typeof requestEmployeeChangeSchema>;
export type DecideEmployeeChange = z.infer<typeof decideEmployeeChangeSchema>;
export type RequestedValue = z.infer<typeof requestedValueSchema>;
export type EmployeeChangeList = z.infer<typeof employeeChangeListSchema>;
