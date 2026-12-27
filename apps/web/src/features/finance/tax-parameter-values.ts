import {
  correctTaxParameterRequestSchema,
  createTaxParameterVersionRequestSchema,
  taxValueProblem,
  type TaxGroup,
  type TaxParameterSummary,
  type TaxUnit,
} from '@arza/contracts';

import { bogotaToday } from '../crm/labels';
import { typedValue } from './tax-parameter-data';

// Valores del formulario de parámetros: lo que se envía a la API y los problemas de cada campo.

export const NEW_PARAMETER = '__nuevo__';

export interface TaxValues {
  readonly key: string;
  readonly newKey: string;
  readonly label: string;
  readonly group: TaxGroup;
  readonly unit: TaxUnit;
  readonly annual: boolean;
  readonly rate: string;
  readonly validFrom: string;
  readonly legalBasis: string;
  readonly tentative: boolean;
}

const MESSAGES: Readonly<Record<string, string>> = {
  key: 'Use mayúsculas, números y guion bajo: IVA_GENERAL',
  label: 'Escriba el nombre del parámetro.',
  rate: 'Escriba el valor solo con números, por ejemplo 19 o 1.927.746',
  valid_from: 'Elija desde qué día rige.',
  legal_basis: 'Escriba el fundamento: la norma y el artículo.',
};

/** El grupo y la unidad: los del parámetro elegido o los escritos para uno nuevo. */
export function kindOf(
  values: TaxValues,
  taxes: readonly TaxParameterSummary[],
): { group: TaxGroup; unit: TaxUnit } {
  const known = taxes.find((tax) => tax.key === values.key);
  return { group: known?.group ?? values.group, unit: known?.unit ?? values.unit };
}

export function createBody(values: TaxValues, unit: TaxUnit): object {
  const isNew = values.key === NEW_PARAMETER;
  return {
    key: isNew ? values.newKey.trim().toUpperCase() : values.key,
    label: isNew ? values.label.trim() : null,
    ...(isNew ? { group: values.group, unit: values.unit, annual: values.annual } : {}),
    valid_from: values.validFrom,
    ...valueBody(values, unit),
  };
}

export function valueBody(values: TaxValues, unit: TaxUnit): object {
  return {
    rate: typedValue(unit, values.rate),
    legal_basis: values.legalBasis.trim(),
    tentative: values.tentative,
  };
}

export function problemsOf(
  values: TaxValues,
  taxes: readonly TaxParameterSummary[],
  correcting: boolean,
): Record<string, string> {
  const { group, unit } = kindOf(values, taxes);
  const result = correcting
    ? correctTaxParameterRequestSchema.safeParse(valueBody(values, unit))
    : createTaxParameterVersionRequestSchema.safeParse(createBody(values, unit));
  const problems: Record<string, string> = {};
  for (const issue of result.success ? [] : result.error.issues) {
    const field = String(issue.path[0] ?? '');
    problems[field] ??= MESSAGES[field] ?? 'Revise este dato.';
  }
  const limit = taxValueProblem(group, unit, typedValue(unit, values.rate));
  if (limit !== null) problems[limit.field] ??= limit.message;
  if (!correcting && group === 'vat' && values.validFrom !== '' && values.validFrom < bogotaToday())
    problems['valid_from'] ??= 'El IVA debe regir desde hoy o más adelante.';
  return problems;
}
