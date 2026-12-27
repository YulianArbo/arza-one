import { z } from 'zod';

import { hrRefSchema } from './selection.js';

// Historia laboral del colaborador (B51, E3, ficha 17.13): la lista oficial es el formato RE-GTH-002
// «Lista de chequeo para la conformación de la historia laboral digital», con sus 19 ítems en cinco
// secciones. Cada ítem queda Recibido («Sí»), Pendiente («No») o No aplica («N.A.», con
// justificación). La autorización de tratamiento de datos se conserva como ítem complementario
// (decisión 12) y cada cargo puede pedir soportes adicionales de la lista «Soportes adicionales del
// expediente». El colaborador sube sus soportes desde Mi perfil y quedan por revisar.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) => textSchema(1, max).nullable().default(null);

function enumOf<T extends Record<string, unknown>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);
}

export const FILE_SECTIONS = {
  identification: '1. Identificación y formación',
  selection: '2. Selección',
  social_security: '3. Seguridad social',
  contractual: '4. Documentos contractuales',
  onboarding: '5. Inducción e información administrativa',
  position: 'Soportes del cargo',
  complementary: 'Complementario',
} as const;
export type FileSection = keyof typeof FILE_SECTIONS;
export const fileSectionSchema = enumOf(FILE_SECTIONS);

/** Los 19 ítems de RE-GTH-002, en su orden, y los complementarios. */
export const FILE_ITEMS = {
  id_document: 'Cédula de ciudadanía o documento de identidad vigente',
  rut: 'RUT actualizado, cuando el cargo o la vinculación lo requiera',
  resume: 'Hoja de vida y soportes de formación académica',
  work_certificates: 'Certificaciones laborales o de experiencia relacionadas con el cargo',
  personnel_requisition: 'Requisición de Personal Aprobada (RPA)',
  selection_report: 'Informe Técnico de Selección del candidato elegido (PR-GTH-001)',
  background_checks: 'Verificación de antecedentes académicos y laborales',
  medical_concept: 'Concepto médico ocupacional de pre-ingreso',
  health_affiliation: 'Afiliación a EPS',
  pension_affiliation: 'Afiliación a fondo de pensión',
  risk_affiliation: 'Afiliación a la ARL, con la clase de riesgo correcta',
  compensation_fund: 'Afiliación a la caja de compensación familiar',
  signed_contract: 'Contrato de trabajo firmado por ambas partes (Ley 527 de 1999)',
  nda: 'Acuerdo de confidencialidad (NDA) suscrito',
  rit_delivery: 'Constancia de entrega del Reglamento Interno de Trabajo (RIT-001)',
  position_profile: 'Constancia de entrega y aceptación de la ficha de cargo (MN-GTH-003)',
  induction_start: 'Inicio del cronograma de inducción (PL-GTH-001)',
  bank_certificate: 'Datos bancarios para el pago de nómina',
  emergency_contact: 'Datos de contacto de emergencia',
  data_authorization: 'Autorización de tratamiento de datos personales',
  severance_choice: 'Fondo de cesantías elegido por el colaborador',
  sensitive_data_authorization: 'Autorización de tratamiento de datos sensibles (salud)',
} as const;
export type FileItem = keyof typeof FILE_ITEMS;
export const fileItemSchema = enumOf(FILE_ITEMS);

/** Número en RE-GTH-002 y sección de cada ítem; el complementario no lleva número. */
export const FILE_ITEM_PLACES: Readonly<
  Record<FileItem, { readonly number: number | null; readonly section: FileSection }>
> = {
  id_document: { number: 1, section: 'identification' },
  rut: { number: 2, section: 'identification' },
  resume: { number: 3, section: 'identification' },
  work_certificates: { number: 4, section: 'identification' },
  personnel_requisition: { number: 5, section: 'selection' },
  selection_report: { number: 6, section: 'selection' },
  background_checks: { number: 7, section: 'selection' },
  medical_concept: { number: 8, section: 'selection' },
  health_affiliation: { number: 9, section: 'social_security' },
  pension_affiliation: { number: 10, section: 'social_security' },
  risk_affiliation: { number: 11, section: 'social_security' },
  compensation_fund: { number: 12, section: 'social_security' },
  signed_contract: { number: 13, section: 'contractual' },
  nda: { number: 14, section: 'contractual' },
  rit_delivery: { number: 15, section: 'contractual' },
  position_profile: { number: 16, section: 'contractual' },
  induction_start: { number: 17, section: 'onboarding' },
  bank_certificate: { number: 18, section: 'onboarding' },
  emergency_contact: { number: 19, section: 'onboarding' },
  data_authorization: { number: null, section: 'complementary' },
  severance_choice: { number: null, section: 'complementary' },
  sensitive_data_authorization: { number: null, section: 'complementary' },
};

/** Ítems que se llenan con los documentos de la vinculación: no se editan a mano. */
export const SYSTEM_FILE_ITEMS: readonly FileItem[] = ['signed_contract', 'data_authorization'];

/** Código de un soporte adicional del cargo: el de su elemento en la lista de la empresa. */
export const extraFileItemSchema = z
  .string()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, 'Código de soporte adicional no válido.');

/** Un ítem del expediente: de RE-GTH-002, el complementario o uno adicional del cargo. */
export const fileItemCodeSchema = z.union([fileItemSchema, extraFileItemSchema]);
export type FileItemCode = z.infer<typeof fileItemCodeSchema>;

export const FILE_ITEM_STATUS = {
  pending: 'Pendiente',
  in_review: 'Por revisar',
  received: 'Recibido',
  not_applicable: 'No aplica',
} as const;
export type FileItemStatus = keyof typeof FILE_ITEM_STATUS;
export const fileItemStatusSchema = enumOf(FILE_ITEM_STATUS);

/** Por qué un ítem no aplica sin que nadie lo haya marcado: el cargo o la forma de vinculación. */
export const FILE_DEFAULT_SOURCES = {
  position: 'Definido en el cargo',
  origin: 'Personal que ya trabajaba',
  optional: 'Solo si entrega datos de salud',
} as const;
export const fileDefaultSourceSchema = enumOf(FILE_DEFAULT_SOURCES);

export const fileEntrySchema = z.object({
  item: fileItemCodeSchema,
  number: z.number().int().min(1).max(19).nullable(),
  section: fileSectionSchema,
  label: z.string(),
  status: fileItemStatusSchema,
  /** Hay un soporte vigente (recibido o por revisar). */
  has_support: z.boolean(),
  /** Observación o justificación de «No aplica». */
  note: z.string().nullable(),
  /** Motivo del último rechazo; el ítem vuelve a quedar pendiente. */
  rejection_reason: z.string().nullable(),
  /** «No aplica» que viene del cargo o de la vinculación, no de una decisión sobre el ítem. */
  default_source: fileDefaultSourceSchema.nullable(),
  /** Se edita a mano: los de la vinculación no. */
  editable: z.boolean(),
  expires_on: dateSchema.nullable().describe('Vencimiento del soporte vigente, si tiene'),
  version: z.number().int().positive(),
});

/** Resultado de la verificación (sección 6 de RE-GTH-002). */
export const fileResultSchema = z.object({
  total: z.number().int().nonnegative(),
  received: z.number().int().nonnegative(),
  missing: z.number().int().nonnegative(),
  not_applicable: z.number().int().nonnegative(),
  /** Conforme: ningún ítem pendiente ni por revisar. */
  conforming: z.boolean(),
  verified_by: hrRefSchema.nullable(),
  verified_on: dateSchema.nullable(),
});

export const FILE_SUPPORT_STATES = {
  in_review: 'Por revisar',
  received: 'Recibido',
  rejected: 'Rechazado',
  replaced: 'Reemplazado',
  withdrawn: 'Retirado',
} as const;
export const fileSupportStateSchema = enumOf(FILE_SUPPORT_STATES);

export const FILE_SUPPORT_SOURCES = {
  hr: 'Talento Humano',
  employee: 'Colaborador',
  system: 'Vinculación',
  migration: 'Registrado antes del historial',
} as const;
export const fileSupportSourceSchema = enumOf(FILE_SUPPORT_SOURCES);

/** Una versión del soporte de un ítem. */
export const fileSupportSchema = z.object({
  id: idSchema,
  file_name: z.string(),
  source: fileSupportSourceSchema,
  state: fileSupportStateSchema,
  uploaded_by: hrRefSchema.nullable(),
  uploaded_at: z.iso.datetime({ offset: true }),
  decided_by: hrRefSchema.nullable(),
  decided_at: z.iso.datetime({ offset: true }).nullable(),
  /** Motivo del rechazo o del retiro. */
  reason: z.string().nullable(),
});
export const fileSupportListResponseSchema = z.object({ data: z.array(fileSupportSchema) });

/** Talento Humano adjunta un soporte ya revisado por el antivirus: queda recibido. */
export const attachFileSupportSchema = z.strictObject({
  file_id: idSchema.describe('Archivo que subió quien adjunta, ya revisado por el antivirus'),
  note: optionalText(500),
  expires_on: dateSchema.nullable().default(null).describe('Vencimiento del soporte, si tiene'),
});

export const FILE_EXPIRY = { soon: 'Por vencer', expired: 'Vencido' } as const;
const EXPIRY_NOTICE_DAYS = 30;

/** Vencido, o por vencer desde 30 días antes; null si no vence o falta más. */
export function fileExpiry(
  expiresOn: string | null,
  today: string,
): keyof typeof FILE_EXPIRY | null {
  if (expiresOn === null) return null;
  const days = (Date.parse(expiresOn) - Date.parse(today)) / 86_400_000;
  if (days < 0) return 'expired';
  return days <= EXPIRY_NOTICE_DAYS ? 'soon' : null;
}

export const reviewFileSupportSchema = z
  .strictObject({
    decision: z.enum(['received', 'rejected']),
    reason: optionalText(500),
  })
  .refine((review) => review.decision === 'received' || (review.reason?.length ?? 0) >= 5, {
    path: ['reason'],
    message: 'Escriba el motivo del rechazo (mínimo 5 caracteres).',
  });

export const withdrawFileSupportSchema = z.strictObject({
  reason: textSchema(10, 500),
});

/** Estado puesto a mano; el soporte se adjunta, revisa o retira con su propia acción. */
export const updateFileEntrySchema = z
  .strictObject({
    status: z.enum(['pending', 'received', 'not_applicable']),
    note: optionalText(500),
  })
  .refine((entry) => entry.status !== 'not_applicable' || (entry.note?.length ?? 0) >= 5, {
    path: ['note'],
    message: 'Justifique por qué no aplica (mínimo 5 caracteres).',
  });

/** El colaborador sube su soporte: queda por revisar. */
export const submitFileSupportSchema = z.strictObject({
  file_id: idSchema.describe('Archivo que subió el colaborador, ya revisado por el antivirus'),
});

/** Lo que ve el colaborador de su propio expediente. */
export const myFileEntrySchema = fileEntrySchema
  .pick({
    item: true,
    number: true,
    section: true,
    label: true,
    status: true,
    rejection_reason: true,
    version: true,
  })
  .extend({
    /** Puede subir o cambiar el soporte: pendiente o por revisar, y no es de la vinculación. */
    can_submit: z.boolean(),
    /** El soporte vigente lo subió el propio colaborador y lo puede abrir. */
    own_support: z.boolean(),
  });
export const myFileResponseSchema = z.object({ data: z.array(myFileEntrySchema) });

/** Soportes del expediente según el cargo. */
export const positionFileRequirementsSchema = z.object({
  not_applicable: z.array(
    z.object({ item: fileItemSchema, justification: z.string(), label: z.string() }),
  ),
  additional: z.array(z.object({ code: extraFileItemSchema, label: z.string() })),
});

export const updatePositionFileRequirementsSchema = z
  .strictObject({
    not_applicable: z
      .array(z.strictObject({ item: fileItemSchema, justification: textSchema(5, 500) }))
      .max(19),
    additional: z.array(extraFileItemSchema).max(30),
  })
  .refine((input) => !input.not_applicable.some(({ item }) => SYSTEM_FILE_ITEMS.includes(item)), {
    path: ['not_applicable'],
    message: 'Los ítems de la vinculación siempre aplican.',
  })
  .refine(
    (input) =>
      new Set(input.not_applicable.map(({ item }) => item)).size === input.not_applicable.length &&
      new Set(input.additional).size === input.additional.length,
    { message: 'Hay ítems repetidos.' },
  );

export type FileEntry = z.infer<typeof fileEntrySchema>;
export type FileResult = z.infer<typeof fileResultSchema>;
export type FileSupport = z.infer<typeof fileSupportSchema>;
export type AttachFileSupport = z.infer<typeof attachFileSupportSchema>;
export type ReviewFileSupport = z.infer<typeof reviewFileSupportSchema>;
export type WithdrawFileSupport = z.infer<typeof withdrawFileSupportSchema>;
export type UpdateFileEntry = z.infer<typeof updateFileEntrySchema>;
export type SubmitFileSupport = z.infer<typeof submitFileSupportSchema>;
export type MyFileEntry = z.infer<typeof myFileEntrySchema>;
export type PositionFileRequirements = z.infer<typeof positionFileRequirementsSchema>;
export type UpdatePositionFileRequirements = z.infer<typeof updatePositionFileRequirementsSchema>;
