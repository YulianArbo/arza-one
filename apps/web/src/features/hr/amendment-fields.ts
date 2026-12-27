import {
  POSITION_CHANGE_KINDS,
  prepareContractAmendmentSchema,
  TELEWORK_KINDS,
  WORK_MODES,
  type ContractAmendmentKind,
  type PrepareContractAmendment,
} from '@arza/contracts';
import { z } from 'zod';

import { bogotaToday } from '../crm/labels';
import { optionsOf, withFlags, yesNoField } from './contract-terms-fields';
import type { HrField } from './hr-form';

// Campos de una prórroga u otrosí (B51 y B52). El otrosí de teletrabajo y el de cargo y salario se
// generan con el formato oficial; la prórroga y las demás modalidades llevan su propio PDF.

interface Option {
  readonly value: string;
  readonly label: string;
}

export interface AmendmentOptions {
  readonly workMode: string;
  readonly positions: readonly Option[];
  readonly bands: readonly Option[];
  readonly signers: readonly Option[];
}

const OFFICIAL = { key: 'document', value: 'official' } as const;

const DOCUMENT: HrField = {
  key: 'document',
  label: 'Documento del otrosí',
  options: [
    { value: 'official', label: 'Generarlo con el formato oficial' },
    { value: 'own', label: 'Adjuntar un PDF ya elaborado' },
  ],
  help: 'Con el formato oficial, usted revisa el PDF antes de enviarlo a firma.',
};

const TELEWORK: readonly HrField[] = [
  { ...DOCUMENT, showWhen: { key: 'work_mode', value: 'telework' } },
  ...[
    yesNoField('first_time', '¿Es la primera vez en esta modalidad?'),
    {
      key: 'telework_kind',
      label: 'Tipo de teletrabajador',
      options: optionsOf(TELEWORK_KINDS),
      help: 'Autónomo: siempre desde su sitio. Móvil: sin sitio fijo. Suplementario: alterna con la oficina.',
    },
    { key: 'workplace', label: 'Dirección del sitio de teletrabajo' },
    { key: 'days', label: 'Días de teletrabajo', help: 'Por ejemplo: lunes, miércoles y viernes.' },
    { key: 'schedule', label: 'Horario' },
    { key: 'equipment', label: 'Equipos que entrega la empresa', type: 'textarea' as const },
    { key: 'software', label: 'Programas y licencias asignados', type: 'textarea' as const },
    { key: 'connectivity', label: 'Requisitos mínimos de internet' },
    {
      key: 'monthly_aid',
      label: 'Auxilio mensual de conectividad en pesos',
      help: 'Sin puntos ni signo de pesos. Escriba 0 si no aplica.',
    },
  ].map((field: HrField) => ({ ...field, showWhen: OFFICIAL })),
];

const POSITION: readonly HrField[] = [
  { ...DOCUMENT, value: 'official' },
  ...[
    {
      key: 'change_kind',
      label: 'Tipo de modificación',
      options: optionsOf(POSITION_CHANGE_KINDS),
    },
    { key: 'manager', label: 'Cargo del jefe inmediato' },
    {
      key: 'acting_until',
      label: 'Duración del encargo (si es un encargo)',
      help: 'La fecha final o la condición con la que termina.',
    },
    {
      key: 'mobility_request',
      label: 'Solicitud de movilidad (opcional)',
      help: 'Su código. Por ejemplo: MOV-2026-01.',
    },
  ].map((field: HrField) => ({ ...field, showWhen: OFFICIAL })),
];

function changeFields(kind: ContractAmendmentKind, options: AmendmentOptions): readonly HrField[] {
  if (kind === 'extension') {
    return [{ key: 'new_ends_on', label: 'Nueva fecha de terminación', type: 'date' }];
  }
  const effective: HrField = {
    key: 'effective_on',
    label: 'Rige desde',
    type: 'date',
    value: bogotaToday(),
  };
  if (kind === 'work_mode') {
    const modes = optionsOf(WORK_MODES).filter(({ value }) => value !== options.workMode);
    return [effective, { key: 'work_mode', label: 'Nueva modalidad', options: modes }, ...TELEWORK];
  }
  return [
    effective,
    { key: 'position_id', label: 'Nuevo cargo principal', options: options.positions },
    { key: 'salary_band', label: 'Banda salarial', options: options.bands },
    { key: 'salary', label: 'Salario mensual en pesos' },
    ...POSITION,
  ];
}

export function amendmentFields(
  kind: ContractAmendmentKind,
  options: AmendmentOptions,
): readonly HrField[] {
  return [
    ...changeFields(kind, options),
    { key: 'company_signer_id', label: 'Firma por la empresa', options: options.signers },
    { key: 'message', label: 'Mensaje a quienes firman (opcional)' },
  ];
}

const CHANGE_KEYS: Readonly<Record<ContractAmendmentKind, readonly string[]>> = {
  extension: ['new_ends_on'],
  position_salary: ['effective_on', 'position_id', 'salary_band', 'salary'],
  work_mode: ['effective_on', 'work_mode'],
};
const TERMS_KEYS: Readonly<Record<ContractAmendmentKind, readonly string[]>> = {
  extension: [],
  position_salary: ['change_kind', 'manager', 'acting_until', 'mobility_request'],
  work_mode: [
    'first_time',
    'telework_kind',
    'workplace',
    'days',
    'schedule',
    'equipment',
    'software',
    'connectivity',
    'monthly_aid',
  ],
};

type Flat = Readonly<Record<string, string | null>>;

function pick(flat: Flat, keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, flat[key] ?? '']));
}

function termsOf(kind: ContractAmendmentKind, flat: Flat) {
  if (flat['document'] !== 'official') return null;
  const values = pick(flat, TERMS_KEYS[kind]);
  if (kind === 'work_mode') return { kind: 'telework', ...withFlags(values, ['first_time']) };
  const optional = (key: string) => (values[key] === '' ? null : values[key]);
  return {
    kind: 'position',
    ...values,
    acting_until: values['change_kind'] === 'acting' ? optional('acting_until') : null,
    mobility_request: optional('mobility_request'),
  };
}

/** El formulario es plano; la API recibe aparte el cambio, sus condiciones y quién firma. */
export function amendmentFormSchema(
  kind: ContractAmendmentKind,
): z.ZodType<PrepareContractAmendment> {
  return z.record(z.string(), z.string().nullable()).transform((flat, context) => {
    const terms = termsOf(kind, flat);
    const file = terms === null ? (flat['file_id'] ?? null) : null;
    const parsed = prepareContractAmendmentSchema.safeParse({
      change: { kind, ...pick(flat, CHANGE_KEYS[kind]) },
      terms,
      file_id: file,
      company_signer_id: flat['company_signer_id'],
      message: flat['message'] === '' ? null : flat['message'],
    });
    if (terms === null && file === null) {
      const message = 'Adjunte el documento en PDF.';
      context.addIssue({ code: 'custom', path: ['file_id'], message });
    }
    if (parsed.success) return parsed.data;
    for (const { path, message } of parsed.error.issues) {
      const [first, second] = path.map(String);
      const nested = first === 'change' || first === 'terms';
      context.addIssue({
        code: 'custom',
        path: [(nested ? second : first) ?? 'form'],
        message,
      });
    }
    return z.NEVER;
  });
}
