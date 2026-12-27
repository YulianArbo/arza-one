import { z } from 'zod';

import { CONTRACT_FORMS, type ContractFormField } from './contract-form-fields.js';

// Revisión de la ficha de un contrato oficial (B52, etapa 4): la misma en el asistente y en la API.

/** Los datos que pide el formato oficial; ninguno si el formato no tiene ficha. */
export function contractFormFields(code: string): readonly ContractFormField[] {
  return CONTRACT_FORMS[code] ?? [];
}

export const contractParticularsSchema = z
  .record(z.string().regex(/^[a-z_]{2,60}$/u), z.string().trim().max(2000))
  .describe('Datos de la ficha del formato oficial, por su clave');

export type ContractParticulars = z.infer<typeof contractParticularsSchema>;

function formatProblem(field: ContractFormField, value: string): string | null {
  if (field.options !== undefined && !field.options.includes(value)) {
    return 'Elija una opción de la lista.';
  }
  if (field.kind === 'integer' && !/^[1-9]\d{0,5}$/u.test(value)) {
    return 'Escriba un número entero mayor que cero.';
  }
  if (field.kind === 'money' && !/^\d{1,16}(\.\d{1,2})?$/u.test(value)) {
    return 'Escriba el valor en pesos, sin puntos de miles.';
  }
  if (field.kind === 'date' && !z.iso.date().safeParse(value).success) return 'Elija la fecha.';
  return null;
}

/** Lo que falta o está mal en la ficha, por la clave de cada campo. */
export function particularsProblems(
  code: string,
  values: ContractParticulars,
): Record<string, string> {
  const problems: Record<string, string> = {};
  for (const field of contractFormFields(code)) {
    const value = values[field.key]?.trim() ?? '';
    if (value === '' && field.optional === true) continue;
    const message = value === '' ? 'Este dato es obligatorio.' : formatProblem(field, value);
    if (message !== null) problems[field.key] = message;
  }
  return problems;
}
