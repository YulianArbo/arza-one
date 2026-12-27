import { z } from 'zod';

// Tipos de contrato laboral y sus fechas (B52, etapa 4). El inicio es siempre la fecha de ingreso.
// Fijo y aprendizaje llevan terminación; obra o labor termina con la obra, así que su fecha es solo
// una referencia; el indefinido no la lleva.

export const CONTRACT_TYPES = {
  indefinite: 'Término indefinido',
  fixed: 'Término fijo',
  work: 'Obra o labor',
  apprenticeship: 'Aprendizaje',
} as const;
export type ContractType = keyof typeof CONTRACT_TYPES;
export const contractTypeSchema = z.enum(
  Object.keys(CONTRACT_TYPES) as [ContractType, ...ContractType[]],
);

export interface ContractDates {
  readonly startsOn: string;
  readonly endsOn: string | null;
}

/** Siempre lleva fecha de terminación. */
export function needsEndDate(type: ContractType): boolean {
  return type === 'fixed' || type === 'apprenticeship';
}

/** Por qué la terminación no es válida para ese tipo de contrato; null si lo es. */
export function contractDatesProblem(type: ContractType, dates: ContractDates): string | null {
  const { startsOn, endsOn } = dates;
  if (endsOn === null) return needsEndDate(type) ? 'Escriba la fecha de terminación.' : null;
  if (type === 'indefinite') return 'Un contrato a término indefinido no lleva terminación.';
  return endsOn > startsOn ? null : 'La terminación debe ser posterior al ingreso.';
}

/** Años que puede durar un contrato nuevo: fijo, art. 46 del CST; aprendizaje, art. 81. */
const MAX_YEARS: Readonly<Partial<Record<ContractType, number>>> = { fixed: 4, apprenticeship: 3 };

function addYears(day: string, years: number): string {
  return `${String(Number(day.slice(0, 4)) + years)}${day.slice(4)}`;
}

/** Por qué un contrato nuevo dura más de lo que permite la ley; null si cumple. */
export function contractLengthProblem(type: ContractType, dates: ContractDates): string | null {
  const years = MAX_YEARS[type];
  if (years === undefined || dates.endsOn === null) return null;
  if (dates.endsOn <= addYears(dates.startsOn, years)) return null;
  return `Este contrato no puede durar más de ${String(years)} años.`;
}
