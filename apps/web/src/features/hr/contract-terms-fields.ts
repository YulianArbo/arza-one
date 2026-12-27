import {
  GUARDIAN_RELATIONSHIPS,
  PAY_FREQUENCIES,
  TRAINING_LEVELS,
  TRAINING_MODES,
  type ContractTerms,
  type ContractType,
} from '@arza/contracts';

import type { HrField } from './hr-form';

// Campos de las condiciones de cada tipo de contrato laboral (B52, etapa 4). La ficha, el cargo,
// las fechas y el salario ya están en la plataforma: aquí solo se pide lo que falta en el formato.

const YES_NO = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Sí' },
] as const;

export function optionsOf(
  labels: Readonly<Record<string, string>>,
): { readonly value: string; readonly label: string }[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

export function yesNoField(key: string, label: string, help?: string): HrField {
  return { key, label, options: YES_NO, value: 'no', ...(help !== undefined && { help }) };
}

const WORKPLACE: readonly HrField[] = [
  {
    key: 'workplace',
    label: 'Lugar de trabajo',
    help: 'La dirección de la oficina o del sitio desde donde trabaja la persona.',
  },
  {
    key: 'schedule',
    label: 'Horario acordado',
    help: 'Por ejemplo: lunes a viernes, de 8:00 a. m. a 5:00 p. m.',
  },
];

const LABOR: readonly HrField[] = [
  ...WORKPLACE,
  {
    key: 'pay_frequency',
    label: 'Periodicidad del pago',
    options: optionsOf(PAY_FREQUENCIES),
    value: 'monthly',
  },
  yesNoField(
    'integral_salary',
    '¿Salario integral?',
    'Solo desde diez salarios mínimos más el factor prestacional (art. 132 del CST).',
  ),
  yesNoField(
    'transport_aid',
    '¿Auxilio de transporte o de conectividad?',
    'Aplica hasta dos salarios mínimos.',
  ),
  yesNoField(
    'work_clothing',
    '¿Dotación?',
    'Aplica hasta dos salarios mínimos (art. 230 del CST).',
  ),
  yesNoField(
    'trust_position',
    '¿Cargo de dirección, confianza o manejo?',
    'Se define por las funciones reales, no por el nombre del cargo (art. 162 del CST).',
  ),
];

const TRIAL: HrField = {
  key: 'trial_days',
  label: 'Período de prueba en días',
  type: 'number',
  help: 'Máximo la quinta parte del plazo y nunca más de 60 días. Escriba 0 si no se pacta.',
};

const APPRENTICE: readonly HrField[] = [
  ...WORKPLACE,
  { key: 'institution', label: 'Institución de formación', value: 'SENA' },
  { key: 'center', label: 'Centro de formación' },
  { key: 'program', label: 'Programa' },
  { key: 'level', label: 'Nivel', options: optionsOf(TRAINING_LEVELS) },
  { key: 'training_mode', label: 'Modalidad de formación', options: optionsOf(TRAINING_MODES) },
  { key: 'enrollment', label: 'Ficha o código de matrícula' },
  { key: 'school_starts_on', label: 'Inicio de la etapa lectiva', type: 'date' },
  { key: 'school_ends_on', label: 'Fin de la etapa lectiva', type: 'date' },
  { key: 'practice_starts_on', label: 'Inicio de la etapa práctica', type: 'date' },
  { key: 'practice_ends_on', label: 'Fin de la etapa práctica', type: 'date' },
  {
    key: 'weekly_hours',
    label: 'Horas semanales',
    type: 'number',
    help: 'Máximo 40; un aprendiz de 15 o 16 años, máximo 30.',
  },
  { key: 'tutor_name', label: 'Tutor en la empresa' },
  { key: 'tutor_position', label: 'Cargo del tutor' },
  { key: 'practice_area', label: 'Área de práctica' },
  yesNoField('sena_quota', '¿Cuenta para la cuota obligatoria de aprendices?'),
  yesNoField(
    'is_minor',
    '¿El aprendiz tiene entre 15 y 17 años?',
    'Necesita la autorización previa del Inspector de Trabajo y la firma de su representante legal.',
  ),
];

/** Representante legal y autorización: solo si el aprendiz es menor de edad. */
const MINOR: readonly HrField[] = (
  [
    { key: 'guardian_name', label: 'Representante legal' },
    {
      key: 'guardian_document',
      label: 'Documento del representante',
      help: 'Tipo y número. Por ejemplo: CC 1000000000.',
    },
    {
      key: 'guardian_relationship',
      label: 'Parentesco',
      options: optionsOf(GUARDIAN_RELATIONSHIPS),
    },
    {
      key: 'guardian_email',
      label: 'Correo del representante',
      type: 'email',
      help: 'A este correo le llega el contrato para firmarlo.',
    },
    { key: 'authorization_number', label: 'Número de la autorización del Inspector de Trabajo' },
    { key: 'authorization_date', label: 'Fecha de la autorización', type: 'date' },
  ] as const satisfies readonly HrField[]
).map((field) => ({ ...field, showWhen: { key: 'is_minor', value: 'yes' } }));

const FIELDS: Readonly<Record<ContractType, readonly HrField[]>> = {
  indefinite: [
    ...LABOR,
    {
      key: 'functions',
      label: 'Funciones principales',
      type: 'textarea',
      help: 'Las del manual de funciones del cargo.',
    },
  ],
  fixed: [
    ...LABOR,
    {
      key: 'cause',
      label: 'Causa del término fijo',
      type: 'textarea',
      help: 'La necesidad temporal que lo justifica: un proyecto, un reemplazo o un pico de trabajo.',
    },
    TRIAL,
  ],
  work: [
    ...LABOR,
    {
      key: 'work_description',
      label: 'Obra o labor contratada',
      type: 'textarea',
      help: 'Precisa y detallada: si no lo es, la ley entiende el contrato a término indefinido.',
    },
    { key: 'deliverables', label: 'Entregables o hitos', type: 'textarea' },
    {
      key: 'completion_criterion',
      label: 'Cómo se sabe que la obra terminó',
      type: 'textarea',
      help: 'Un hecho objetivo. Por ejemplo: la firma del acta de entrega final.',
    },
    {
      key: 'estimated_months',
      label: 'Duración estimada en meses',
      type: 'number',
      help: 'Es una referencia: el contrato termina cuando termina la obra.',
    },
    TRIAL,
  ],
  apprenticeship: [...APPRENTICE, ...MINOR],
};

/** Lo guardado, como lo muestra el formulario. */
function savedValues(terms: ContractTerms | null): Record<string, string> {
  if (terms === null) return {};
  const minor = terms.type === 'apprenticeship' ? terms.minor : null;
  const entries = Object.entries({
    ...terms,
    ...minor,
    is_minor: minor !== null,
    authorization_number: minor?.number,
    authorization_date: minor?.issued_on,
  });
  return Object.fromEntries(
    entries.flatMap(([key, value]) => {
      if (typeof value === 'boolean') return [[key, value ? 'yes' : 'no']];
      return typeof value === 'string' || typeof value === 'number' ? [[key, String(value)]] : [];
    }),
  );
}

export function contractTermsFields(
  type: ContractType,
  terms: ContractTerms | null,
): readonly HrField[] {
  const saved = savedValues(terms);
  return FIELDS[type].map((field) => ({
    ...field,
    value: saved[field.key] ?? field.value ?? '',
  }));
}

const FLAGS = [
  'integral_salary',
  'transport_aid',
  'work_clothing',
  'trust_position',
  'sena_quota',
] as const;

/** Los «Sí» y «No» viajan como verdadero y falso. */
export function withFlags(
  values: Record<string, string>,
  flags: readonly string[],
): Record<string, string | boolean> {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      flags.includes(key) ? value === 'yes' : value,
    ]),
  );
}

const MINOR_KEYS = ['is_minor', ...MINOR.map(({ key }) => key)];

/** El cuerpo que espera la API a partir del formulario plano. */
export function contractTermsBody(
  type: ContractType,
  values: Record<string, string>,
  authorization: string | null,
): Record<string, unknown> {
  const own = Object.fromEntries(
    Object.entries(values).filter(([key]) => !MINOR_KEYS.includes(key)),
  );
  const terms = { type, ...withFlags(own, FLAGS) };
  if (type !== 'apprenticeship') return terms;
  if (values['is_minor'] !== 'yes') return { ...terms, minor: null };
  return {
    ...terms,
    minor: {
      guardian_name: values['guardian_name'],
      guardian_document: values['guardian_document'],
      guardian_relationship: values['guardian_relationship'],
      guardian_email: values['guardian_email'],
      number: values['authorization_number'],
      issued_on: values['authorization_date'],
      file_id: authorization,
    },
  };
}
