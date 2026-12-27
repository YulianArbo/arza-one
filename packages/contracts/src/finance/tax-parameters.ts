import { z } from 'zod';

// Parámetros tributarios vigentes (numeral 12.4, fin_tax_parameters). Llegan en B23 porque las
// cotizaciones calculan el impuesto con la tarifa vigente validada por el Contador (ficha 17.6);
// Finanzas (B31) los amplía. Cada clave tiene vigencias: un cambio crea una vigencia nueva y cierra
// la anterior el día antes, sin sobrescribirla. Desde B52 (etapa 5) guarda también retenciones,
// salarios, recargos y aportes, y un valor rige solo cuando otra persona de Finanzas lo autoriza.

/** Códigos estables de los errores de Finanzas (numeral 14.2). */
export const FINANCE_ERROR_CODES = {
  taxParameterUnknown: 'FIN_TAX_PARAMETER_UNKNOWN',
  taxValidFromInvalid: 'FIN_TAX_VALID_FROM_INVALID',
  taxTentative: 'FIN_TAX_TENTATIVE',
  invoiceNotFound: 'FIN_INVOICE_NOT_FOUND',
  milestoneNotBillable: 'FIN_MILESTONE_NOT_BILLABLE',
  invoiceStatusInvalid: 'FIN_INVOICE_STATUS_INVALID',
  fiscalFileInvalid: 'FIN_FISCAL_FILE_INVALID',
  creditNoteInvalid: 'FIN_CREDIT_NOTE_INVALID',
  paymentInvalid: 'FIN_PAYMENT_INVALID',
  recordNotFound: 'FIN_RECORD_NOT_FOUND',
  recordInvalid: 'FIN_RECORD_INVALID',
  statusInvalid: 'FIN_STATUS_INVALID',
  segregationRequired: 'FIN_SEGREGATION_REQUIRED',
  periodClosed: 'FIN_PERIOD_CLOSED',
  periodNotClosable: 'FIN_PERIOD_NOT_CLOSABLE',
  exportTooLarge: 'FIN_EXPORT_TOO_LARGE',
} as const;

/** Clave de un parámetro tributario, como IVA_GENERAL. */
export const taxKeySchema = z
  .string()
  .trim()
  .regex(/^[A-Z][A-Z0-9_]{1,39}$/u, 'Use mayúsculas, números y guion bajo: IVA_GENERAL')
  .describe('Clave del parámetro tributario');

/** Tarifa en porcentaje con hasta dos decimales, como «19» o «19.00». */
export const taxRateSchema = z
  .string()
  .trim()
  .regex(/^\d{1,3}(\.\d{1,2})?$/u, 'Escriba la tarifa en porcentaje, con punto decimal: 19.00')
  .refine((rate) => Number(rate) <= 100, 'La tarifa no puede pasar de 100 %.')
  .describe('Tarifa en porcentaje');

const calendarDate = z.iso.date();

/** Grupos en que se organiza la pantalla, en su orden. Solo «vat» llega a las cotizaciones. */
export const TAX_GROUPS = {
  vat: 'IVA',
  withholding: 'Retenciones',
  income: 'Impuesto de renta',
  municipal: 'Impuestos municipales',
  other_tax: 'Otros impuestos',
  reference: 'Valores de referencia',
  salary: 'Salario y auxilio de transporte',
  workday: 'Jornada de trabajo',
  surcharge: 'Horas extras y recargos',
  social_security: 'Seguridad social y aportes',
  benefit: 'Prestaciones sociales',
} as const;

/** Unidades en que se expresa un valor. */
export const TAX_UNITS = {
  percent: 'Porcentaje (%)',
  per_thousand: 'Por mil (‰)',
  cop: 'Pesos ($)',
  uvt: 'UVT',
  smmlv: 'Salarios mínimos (SMMLV)',
  hours: 'Horas',
  days: 'Días',
} as const;

export const TAX_PARAMETER_STATUSES = {
  proposed: 'Por autorizar',
  approved: 'Autorizado',
  rejected: 'Rechazado',
} as const;

function keysOf<K extends string>(labels: Readonly<Record<K, string>>): [K, ...K[]] {
  return Object.keys(labels) as [K, ...K[]];
}

export const taxGroupSchema = z.enum(keysOf(TAX_GROUPS)).describe('Grupo del parámetro');
export const taxUnitSchema = z.enum(keysOf(TAX_UNITS)).describe('Unidad del valor');

/** Valor de un parámetro, en su unidad, con hasta cuatro decimales: «1750905» o «0.522». */
export const taxValueSchema = z
  .string()
  .trim()
  .regex(/^\d{1,14}(\.\d{1,4})?$/u, 'Escriba solo números, con punto decimal: 0.522')
  .describe('Valor en su unidad');

/** El problema de un valor según su grupo y su unidad, o nada si es válido. */
export function taxValueProblem(
  group: TaxGroup,
  unit: TaxUnit,
  value: string,
): { readonly field: 'rate' | 'unit'; readonly message: string } | null {
  if (group === 'vat' && unit !== 'percent') {
    return { field: 'unit', message: 'El IVA se registra en porcentaje.' };
  }
  if (unit === 'percent' && Number(value) > 100) {
    return { field: 'rate', message: 'La tarifa no puede pasar de 100 %.' };
  }
  if (unit === 'per_thousand' && Number(value) > 1000) {
    return { field: 'rate', message: 'La tarifa no puede pasar de 1.000 por mil.' };
  }
  if (group === 'vat' && !taxRateSchema.safeParse(value).success) {
    return { field: 'rate', message: 'El IVA admite hasta dos decimales.' };
  }
  return null;
}

const personSchema = z.object({ id: z.uuid(), name: z.string() }).nullable();

export const taxParameterVersionSchema = z.object({
  id: z.uuid(),
  rate: taxValueSchema,
  valid_from: calendarDate,
  valid_to: calendarDate.nullable().describe('Último día de vigencia; vacío si sigue'),
  legal_basis: z.string(),
  status: z.enum(keysOf(TAX_PARAMETER_STATUSES)).describe('Solo un valor autorizado rige'),
  tentative: z.boolean().describe('Por confirmar: aún no se puede autorizar'),
  created_at: z.iso.datetime({ offset: true }),
  created_by: personSchema.describe('Quién cargó el valor; vacío si lo cargó el sistema'),
  mine: z.boolean().describe('Lo cargó quien consulta: lo autoriza otra persona'),
  decided_at: z.iso.datetime({ offset: true }).nullable(),
  decided_by: personSchema.describe('Quién lo autorizó o lo rechazó'),
  decision_note: z.string().nullable(),
  version: z.int().positive().describe('Para el encabezado If-Match'),
});

export const taxParameterSummarySchema = z.object({
  key: taxKeySchema,
  label: z.string(),
  group: taxGroupSchema,
  unit: taxUnitSchema,
  annual: z.boolean().describe('Cambia cada 1 de enero'),
  current: taxParameterVersionSchema.nullable().describe('Vigencia de hoy'),
  scheduled: taxParameterVersionSchema.nullable().describe('Vigencia que empieza más adelante'),
  pending: z.array(taxParameterVersionSchema).describe('Por autorizar, del más antiguo al último'),
});

export const taxParameterListResponseSchema = z.object({
  data: z.array(taxParameterSummarySchema),
});

export const taxParameterHistoryResponseSchema = z.object({
  key: taxKeySchema,
  label: z.string(),
  data: z.array(taxParameterVersionSchema).describe('De la más reciente a la más antigua'),
});

const labelSchema = z.string().trim().min(3, 'Escriba al menos tres letras.').max(120);
const legalBasisSchema = z
  .string()
  .trim()
  .min(5, 'Escriba el fundamento: la norma y el artículo.')
  .max(500);

const valueFields = {
  rate: taxValueSchema,
  legal_basis: legalBasisSchema,
  tentative: z
    .boolean()
    .default(false)
    .describe('Por confirmar: la norma aún no sale o no se ha verificado'),
};

/** Valor nuevo de un parámetro existente o un parámetro nuevo (con su nombre, grupo y unidad). */
export const createTaxParameterVersionRequestSchema = z
  .strictObject({
    key: taxKeySchema,
    label: labelSchema.nullable().default(null).describe('Obligatorio solo para una clave nueva'),
    group: taxGroupSchema.default('vat').describe('Solo se usa en una clave nueva'),
    unit: taxUnitSchema.default('percent').describe('Solo se usa en una clave nueva'),
    annual: z.boolean().default(false).describe('Solo se usa en una clave nueva'),
    valid_from: calendarDate.describe('Primer día de la vigencia'),
    ...valueFields,
  })
  .describe('Valor nuevo; no rige hasta que otra persona lo autorice');

/** Corrección de un valor que aún no se autoriza. */
export const correctTaxParameterRequestSchema = z.strictObject(valueFields);

export const decideTaxParameterRequestSchema = z
  .strictObject({
    decision: z.enum(['approve', 'reject']),
    note: z.string().trim().min(5, 'Explique el motivo.').max(500).nullable().default(null),
  })
  .refine((body) => body.decision === 'approve' || body.note !== null, {
    path: ['note'],
    message: 'Explique por qué lo rechaza.',
  });

export type TaxGroup = keyof typeof TAX_GROUPS;
export type TaxUnit = keyof typeof TAX_UNITS;
export type CorrectTaxParameterRequest = z.infer<typeof correctTaxParameterRequestSchema>;
export type DecideTaxParameterRequest = z.infer<typeof decideTaxParameterRequestSchema>;
export type TaxParameterVersion = z.infer<typeof taxParameterVersionSchema>;
export type TaxParameterSummary = z.infer<typeof taxParameterSummarySchema>;
export type TaxParameterListResponse = z.infer<typeof taxParameterListResponseSchema>;
export type TaxParameterHistoryResponse = z.infer<typeof taxParameterHistoryResponseSchema>;
export type CreateTaxParameterVersionRequest = z.infer<
  typeof createTaxParameterVersionRequestSchema
>;
