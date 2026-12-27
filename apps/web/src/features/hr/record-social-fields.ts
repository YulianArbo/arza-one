import {
  AFFILIATION_STATUS,
  RISK_CLASSES,
  SOCIAL_SECURITY,
  type SocialSecurityKind,
  type SocialSecurityRecord,
} from '@arza/contracts';

import { sourceHint, useCatalog } from '../organization/queries';
import { optionsOf } from './hr-dialog';
import type { HrField } from './hr-form';
import { entityOptions } from './record-voluntary-plan';

// Campos del formulario de cada subsistema de la seguridad social (B52).

const AFFILIATED = { key: 'status', value: 'affiliated' } as const;
const YES_NO = { no: 'No', si: 'Sí' } as const;

function healthFields({ health }: SocialSecurityRecord): readonly HrField[] {
  return [
    {
      key: 'special_regime',
      label: 'Régimen especial o de excepción (si no es una EPS)',
      hint: 'Fuerzas Militares y Policía, Magisterio, Ecopetrol o universidades públicas.',
      required: false,
      value: health.special_regime ?? '',
    },
  ];
}

function pensionFields({ pension }: SocialSecurityRecord): readonly HrField[] {
  return [
    {
      key: 'pensioner',
      label: 'Pensionado: no cotiza a pensión',
      hint: 'Si es pensionado, adjunte la resolución.',
      options: optionsOf(YES_NO),
      value: pension.pensioner ? 'si' : 'no',
    },
  ];
}

function riskFields({ risk }: SocialSecurityRecord): readonly HrField[] {
  return [
    {
      key: 'risk_class',
      label: 'Clase de riesgo',
      options: optionsOf(RISK_CLASSES),
      value: risk.risk_class ?? '',
      showWhen: AFFILIATED,
    },
    {
      key: 'late_justification',
      label: 'Justificación, si la cobertura empieza después del ingreso',
      required: false,
      type: 'textarea',
      value: risk.late_justification ?? '',
    },
  ];
}

const EXTRA_FIELDS: Partial<
  Record<SocialSecurityKind, (data: SocialSecurityRecord) => readonly HrField[]>
> = { health: healthFields, pension: pensionFields, risk: riskFields };

function dateFields(kind: SocialSecurityKind, data: SocialSecurityRecord): readonly HrField[] {
  const affiliated: HrField = {
    key: 'affiliated_on',
    label: kind === 'severance' ? 'Fecha en que el colaborador lo eligió' : 'Fecha de afiliación',
    type: 'date',
    value: data[kind].affiliated_on ?? '',
    showWhen: AFFILIATED,
  };
  if (kind === 'risk') return [affiliated];
  const coverage: HrField = {
    key: 'coverage_starts_on',
    label: 'Inicio de la cobertura',
    type: 'date',
    required: false,
    value: data[kind].coverage_starts_on ?? '',
    showWhen: AFFILIATED,
  };
  return [affiliated, coverage];
}

export function useAffiliationFields(
  kind: SocialSecurityKind,
  data: SocialSecurityRecord,
): readonly HrField[] {
  const catalog = useCatalog(SOCIAL_SECURITY[kind].catalog).data;
  const { status, entity, justification } = data[kind];
  return [
    { key: 'status', label: 'Estado', options: optionsOf(AFFILIATION_STATUS), value: status },
    {
      key: 'entity',
      label: 'Entidad',
      hint: sourceHint(catalog),
      required: kind !== 'health',
      options: entityOptions(catalog?.items ?? [], entity),
      value: entity ?? '',
      showWhen: AFFILIATED,
    },
    ...dateFields(kind, data),
    {
      key: 'justification',
      label: 'Por qué no aplica',
      value: justification ?? '',
      showWhen: { key: 'status', value: 'not_applicable' },
    },
    ...(EXTRA_FIELDS[kind]?.(data) ?? []),
  ];
}
