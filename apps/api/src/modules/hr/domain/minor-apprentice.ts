import { maxApprenticeHours, MIN_APPRENTICE_AGE, type ContractTerms } from '@arza/contracts';

import { ageOn, isMinorOn } from './employee-record.js';

const NO_AUTHORIZATION =
  'El aprendiz es menor de edad: registre en las condiciones del contrato a su representante legal y la autorización del Inspector de Trabajo (Ley 1098 de 2006, art. 113).';

/**
 * Reglas del aprendiz menor de edad (CT-GTH-003, cláusula 19): de 15 a 17 años, con autorización
 * del Inspector de Trabajo, representante legal y menos horas. Null si no hay problema.
 */
export function minorProblem(
  terms: ContractTerms | null,
  birthDate: string,
  hireDate: string,
): string | null {
  if (!isMinorOn(birthDate, hireDate)) return null;
  const age = ageOn(birthDate, hireDate);
  if (age < MIN_APPRENTICE_AGE) return 'La edad mínima para el contrato de aprendizaje es 15 años.';
  if (terms?.type !== 'apprenticeship' || terms.minor === null) return NO_AUTHORIZATION;
  if (terms.minor.issued_on > hireDate) {
    return 'La autorización del Inspector de Trabajo debe ser anterior al ingreso.';
  }
  const hours = maxApprenticeHours(age);
  if (terms.weekly_hours <= hours) return null;
  return `Un aprendiz de ${String(age)} años trabaja máximo ${String(hours)} horas semanales.`;
}
