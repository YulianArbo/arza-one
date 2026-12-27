import { z } from 'zod';

import { dateSchema, enumOf, fileId, optional } from './employee-record-fields.js';

// Seguridad social de la ficha del colaborador (B52): cada subsistema es independiente.

export const AFFILIATION_STATUS = {
  affiliated: 'Afiliado',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
} as const;
export const RISK_CLASSES = {
  I: 'Clase I',
  II: 'Clase II',
  III: 'Clase III',
  IV: 'Clase IV',
  V: 'Clase V',
} as const;

/** Subsistemas y el catálogo del que sale la entidad de cada uno. */
export const SOCIAL_SECURITY = {
  health: { label: 'Salud (EPS)', catalog: 'hr_health_insurers' },
  pension: { label: 'Pensión', catalog: 'hr_pension_funds' },
  risk: { label: 'Riesgos laborales (ARL)', catalog: 'hr_occupational_risk_insurers' },
  family: { label: 'Caja de compensación', catalog: 'hr_family_compensation_funds' },
  severance: { label: 'Fondo de cesantías', catalog: 'hr_severance_funds' },
} as const;
export type SocialSecurityKind = keyof typeof SOCIAL_SECURITY;
export const SOCIAL_SECURITY_KINDS = Object.keys(SOCIAL_SECURITY) as SocialSecurityKind[];

export const VOLUNTARY_PLAN_TYPES = {
  prepaid: 'Medicina prepagada',
  complementary: 'Plan complementario',
  policy: 'Póliza de salud',
} as const;
export const VOLUNTARY_PLANS_CATALOG = 'hr_voluntary_health_plans';

const affiliationFields = {
  status: enumOf(AFFILIATION_STATUS),
  entity: optional(40).describe('Código de la entidad en su catálogo'),
  affiliated_on: dateSchema
    .nullable()
    .default(null)
    .describe('Fecha de afiliación; en cesantías, la de la elección del colaborador'),
  coverage_starts_on: dateSchema
    .nullable()
    .default(null)
    .describe('En la ARL la calcula la API: el día siguiente a la afiliación'),
  justification: optional(500).describe('Por qué no aplica'),
  support_file_id: fileId,
};

interface AffiliationValue {
  readonly status: keyof typeof AFFILIATION_STATUS;
  readonly entity: string | null;
  readonly affiliated_on: string | null;
  readonly justification: string | null;
}

/** Afiliado pide la entidad y la fecha; «No aplica», la justificación. */
function checkAffiliation(
  value: AffiliationValue,
  context: z.RefinementCtx,
  entityElsewhere = false,
): void {
  const add = (path: string, message: string): void => {
    context.addIssue({ code: 'custom', path: [path], message });
  };
  if (value.status === 'not_applicable' && (value.justification?.length ?? 0) < 5) {
    add('justification', 'Justifique por qué no aplica (mínimo 5 caracteres).');
  }
  if (value.status !== 'affiliated') return;
  if (value.entity === null && !entityElsewhere) add('entity', 'Elija la entidad de la lista.');
  if (value.affiliated_on === null) add('affiliated_on', 'Escriba la fecha de afiliación.');
}

export const plainAffiliationSchema = z
  .strictObject(affiliationFields)
  .superRefine((value, context) => {
    checkAffiliation(value, context);
  });

export const healthAffiliationSchema = z
  .strictObject({
    ...affiliationFields,
    special_regime: optional(160).describe('Régimen especial o de excepción, si no es una EPS'),
  })
  .superRefine((value, context) => {
    checkAffiliation(value, context, value.special_regime !== null);
  });

export const pensionAffiliationSchema = z
  .strictObject({
    ...affiliationFields,
    pensioner: z.boolean().default(false).describe('Pensionado: no cotiza a pensión'),
  })
  .superRefine((value, context) => {
    if (!value.pensioner) {
      checkAffiliation(value, context);
      return;
    }
    if (value.support_file_id !== null) return;
    const message = 'Adjunte la resolución de la pensión.';
    context.addIssue({ code: 'custom', path: ['support_file_id'], message });
  });

export const riskAffiliationSchema = z
  .strictObject({
    ...affiliationFields,
    risk_class: enumOf(RISK_CLASSES).nullable().default(null),
    late_justification: optional(500).describe('Por qué la cobertura empieza después del ingreso'),
  })
  .superRefine((value, context) => {
    checkAffiliation(value, context);
    if (value.status !== 'affiliated' || value.risk_class !== null) return;
    context.addIssue({
      code: 'custom',
      path: ['risk_class'],
      message: 'Elija la clase de riesgo.',
    });
  });

export const voluntaryPlanSchema = z
  .strictObject({
    type: enumOf(VOLUNTARY_PLAN_TYPES),
    entity: optional(40),
    other_entity: optional(160).describe('Cuál, si la entidad no está en la lista'),
    number: optional(60).describe('Número de contrato o de póliza'),
  })
  .refine((plan) => (plan.entity === null) !== (plan.other_entity === null), {
    path: ['entity'],
    message: 'Elija la entidad o escriba cuál es.',
  });

export const socialSecurityRecordSchema = z.strictObject({
  health: healthAffiliationSchema,
  pension: pensionAffiliationSchema,
  risk: riskAffiliationSchema,
  family: plainAffiliationSchema,
  severance: plainAffiliationSchema,
  voluntary_plan: voluntaryPlanSchema.nullable().default(null),
});

export type SocialSecurityRecord = z.infer<typeof socialSecurityRecordSchema>;
