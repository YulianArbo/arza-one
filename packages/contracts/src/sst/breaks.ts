import { z } from 'zod';

import { reportPeriodSchema } from '../core/reports.js';

import {
  sstDateSchema,
  sstEnumOf,
  sstIdSchema,
  sstOptionalText,
  sstRefSchema,
  sstTextSchema,
} from './common.js';

// Pausas activas (B53, paso 1). El colaborador solo dice qué pausa hace; la persona, la hora, los
// minutos, el cargo, el área y la sede los pone el servidor. Nunca se preguntan dolores, síntomas
// ni diagnósticos. Lo que alguien prefiere evitar puede insinuar una condición de salud: va cifrado
// y solo lo ven esa persona y SST.

/** Tipos de pausa y lo que se puede evitar: catálogos editables. */
export const BREAK_TYPES_CATALOG = 'sst_break_types';
export const BREAK_AVOID_CATALOG = 'sst_break_avoid';

/** Una pausa iniciada y no terminada se descarta después de estos minutos. */
export const BREAK_EXPIRY_MINUTES = 60;

const minutesSchema = z.number().int('Escriba minutos enteros.').min(1).max(30);
const catalogCodeSchema = z.string().trim().min(1).max(20);
const timestampSchema = z.iso.datetime({ offset: true });

// Material ---------------------------------------------------------------------------------------

export const BREAK_MATERIAL_STATUS = {
  draft: 'Borrador',
  published: 'Publicado',
  retired: 'Retirado',
} as const;
export type BreakMaterialStatus = keyof typeof BREAK_MATERIAL_STATUS;

export const BREAK_POSTURES = { sitting: 'Sin levantarse', standing: 'De pie' } as const;

/** Movimiento que muestra la figura en cada paso. */
export const BREAK_MOVEMENTS = {
  calm: 'Quieta, respirando',
  far: 'Mirar lejos',
  eyes: 'Mover los ojos',
  neck: 'Inclinar la cabeza',
  shoulders: 'Subir los hombros',
  open: 'Abrir los brazos',
  hands: 'Mover las manos',
  up: 'Subir los brazos',
  lean: 'Inclinarse a los lados',
} as const;

const breakStepSchema = z.strictObject({
  title: sstTextSchema(3, 120),
  detail: sstOptionalText(300),
  movement: sstEnumOf(BREAK_MOVEMENTS).default('calm'),
});

const videoUrlSchema = z
  .url({ protocol: /^https$/u, error: 'Escriba el enlace completo, que empiece por https://' })
  .max(500);

export const saveBreakMaterialSchema = z.strictObject({
  title: sstTextSchema(3, 100),
  type: catalogCodeSchema.describe('Código del catálogo de tipos de pausa'),
  minutes: minutesSchema,
  posture: sstEnumOf(BREAK_POSTURES),
  with_music: z.boolean().default(false),
  steps: z.array(breakStepSchema).max(12, 'Una rutina tiene máximo 12 pasos.').default([]),
  file_id: sstIdSchema.nullable().default(null).describe('PDF o imagen ya revisada'),
  video_url: videoUrlSchema.nullable().default(null),
  source: sstTextSchema(3, 200).describe('Fuente o autor del material'),
});

/** Lo que ve quien va a hacer la pausa. */
export const breakMaterialSchema = z.object({
  id: sstIdSchema,
  title: z.string(),
  type: z.string(),
  type_label: z.string(),
  minutes: z.number().int().positive(),
  posture: sstEnumOf(BREAK_POSTURES),
  with_music: z.boolean(),
  steps: z.array(breakStepSchema),
  has_file: z.boolean(),
  video_url: z.string().nullable(),
  source: z.string(),
});
export const breakMaterialListResponseSchema = z.object({ data: z.array(breakMaterialSchema) });

/** Lo que ve SST: además, el estado y el archivo para poder editarlo. */
export const managedBreakMaterialSchema = breakMaterialSchema.extend({
  status: sstEnumOf(BREAK_MATERIAL_STATUS),
  file_id: sstIdSchema.nullable(),
  version: z.number().int().positive(),
});
export const managedBreakMaterialListResponseSchema = z.object({
  data: z.array(managedBreakMaterialSchema),
});

// Programa ---------------------------------------------------------------------------------------

const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/u, 'Escriba la hora como HH:MM, de 00:00 a 23:59.');

const programFields = {
  pauses_per_day: z.number().int().min(1).max(6),
  min_minutes: minutesSchema.describe('Duración mínima para que la pausa cuente'),
  suggested_times: z.array(timeOfDaySchema).describe('Una hora por cada pausa del día, en orden'),
  days: z.array(z.number().int().min(1).max(7)).min(1).describe('1 = lunes … 7 = domingo'),
  reminder: z.boolean(),
  valid_from: sstDateSchema,
};

export const createBreakProgramSchema = z
  .strictObject(programFields)
  .refine((input) => input.suggested_times.length === input.pauses_per_day, {
    path: ['suggested_times'],
    message: 'Escriba una hora sugerida por cada pausa del día.',
  })
  .refine(
    ({ suggested_times: times }) =>
      times.every((time, index) => index === 0 || time > (times[index - 1] ?? '')),
    { path: ['suggested_times'], message: 'Las horas van en orden y sin repetir.' },
  )
  .refine((input) => new Set(input.days).size === input.days.length, {
    path: ['days'],
    message: 'Hay días repetidos.',
  });

export const breakProgramSchema = z.object({
  id: sstIdSchema,
  ...programFields,
  valid_to: sstDateSchema.nullable().describe('Último día; null si sigue vigente'),
  version: z.number().int().positive(),
});
export const breakProgramListResponseSchema = z.object({ data: z.array(breakProgramSchema) });

// Registro ---------------------------------------------------------------------------------------

export const BREAK_FORMS = {
  guided: 'Guiada',
  self_marked: 'Marcada por el colaborador',
  led: 'Dirigida en grupo',
} as const;

export const BREAK_STATUS = { open: 'En curso', done: 'Hecha', voided: 'Anulada' } as const;

/** Una pausa propia. */
export const ownBreakSchema = z.object({
  id: sstIdSchema,
  date: sstDateSchema,
  activity: z.string(),
  material_id: sstIdSchema.nullable(),
  form: sstEnumOf(BREAK_FORMS),
  status: sstEnumOf(BREAK_STATUS),
  started_at: timestampSchema,
  finished_at: timestampSchema.nullable(),
  paused_at: timestampSchema.nullable(),
  paused_seconds: z.number().int().nonnegative(),
  minutes: z.number().int().nonnegative().nullable(),
  counts: z.boolean().describe('Cumplió la duración mínima del programa'),
  void_reason: z.string().nullable(),
  version: z.number().int().positive(),
});

/** Por qué hoy hay o no hay pausas programadas para la persona. */
export const BREAK_DAY_STATES = {
  programmed: 'Con pausas programadas',
  not_programmed: 'Hoy no hay pausas programadas',
  absent: 'Ausente',
  no_program: 'SST está preparando el programa',
} as const;

export const myBreaksSchema = z.object({
  now: timestampSchema.describe('Hora del servidor, para el reloj de la pantalla'),
  date: sstDateSchema,
  state: sstEnumOf(BREAK_DAY_STATES),
  program: breakProgramSchema.nullable(),
  programmed: z.number().int().nonnegative(),
  counted: z.number().int().nonnegative(),
  next_time: z.string().nullable().describe('Hora sugerida de la pausa que sigue'),
  open: ownBreakSchema.nullable(),
  routine: breakMaterialSchema.nullable().describe('Rutina que SST le asignó'),
  history: z.array(ownBreakSchema),
});

export const startBreakSchema = z.strictObject({ material_id: sstIdSchema });

export const RECORDED_ACTIVITIES = {
  material: 'Del material publicado',
  own: 'Otra, por mi cuenta',
  group: 'Pausa dirigida en grupo',
} as const;

export const recordBreakSchema = z
  .strictObject({
    activity: sstEnumOf(RECORDED_ACTIVITIES),
    material_id: sstIdSchema.nullable().default(null),
    minutes: minutesSchema.describe('Cuánto duró; terminó ahora, según la hora del servidor'),
  })
  .refine((input) => (input.activity === 'material') === (input.material_id !== null), {
    path: ['material_id'],
    message: 'Escoja la pausa que hizo.',
  });

// Ajustes pedidos --------------------------------------------------------------------------------

const avoidSchema = z.array(catalogCodeSchema).min(1, 'Escoja al menos una opción.').max(20);
export const requestBreakAdjustmentSchema = z.strictObject({ avoid: avoidSchema });

export const ownBreakAdjustmentResponseSchema = z.object({
  data: z
    .object({ avoid: z.array(z.string()), routine: sstRefSchema.nullable(), attended: z.boolean() })
    .nullable(),
});

export const breakAdjustmentSchema = z.object({
  id: sstIdSchema,
  employee: sstRefSchema,
  requested_at: timestampSchema,
  avoid: z.array(z.object({ code: z.string(), label: z.string() })),
  routine: sstRefSchema.nullable(),
  attended: z.boolean(),
  version: z.number().int().positive(),
});
export const breakAdjustmentListResponseSchema = z.object({
  data: z.array(breakAdjustmentSchema),
});

export const assignBreakRoutineSchema = z.strictObject({ material_id: sstIdSchema });

// Control ----------------------------------------------------------------------------------------

export const breakDateQuerySchema = z.strictObject({ date: sstDateSchema.optional() });

const countSchema = z.number().int().nonnegative();
const percentSchema = z.number().int().min(0).max(100).nullable();
const breakFiguresSchema = z.object({
  programmed: countSchema,
  done: countSchema.describe('Pausas que cuentan, con tope por persona y día'),
  percent: percentSchema.describe('null si no había nada programado'),
  people: countSchema.describe('Personas con pausas programadas'),
  participants: countSchema.describe('Personas con al menos una pausa que cuenta'),
});
const breakDayFiguresSchema = breakFiguresSchema.extend({ date: sstDateSchema });

/** Solo cifras, sin nombres: también lo ven Dirección, Calidad, Talento humano y el Auditor. */
export const breakSummarySchema = z.object({
  program: breakProgramSchema.nullable(),
  day: breakDayFiguresSchema,
  month: breakFiguresSchema.describe('Del primer día del mes a la fecha consultada, inclusive'),
  days: z.array(breakDayFiguresSchema).describe('Los días del mes con pausas programadas'),
});

export const breakRecordSchema = z.object({
  id: sstIdSchema,
  date: sstDateSchema,
  employee: sstRefSchema,
  document: z.string().nullable(),
  position: z.string(),
  area: z.string(),
  site: z.string().nullable(),
  activity: z.string(),
  form: sstEnumOf(BREAK_FORMS),
  status: sstEnumOf(BREAK_STATUS),
  started_at: timestampSchema,
  finished_at: timestampSchema,
  minutes: countSchema,
  counts: z.boolean(),
  void_reason: z.string().nullable(),
  version: z.number().int().positive(),
});
/** Estado de una pausa del registro, igual en la pantalla y en el Excel. */
export function breakRecordState(record: {
  readonly status: string;
  readonly counts: boolean;
}): string {
  if (record.status === 'voided') return BREAK_STATUS.voided;
  return record.counts ? BREAK_STATUS.done : 'Corta: no cuenta';
}

export const breakRecordListResponseSchema = z.object({ data: z.array(breakRecordSchema) });

export const breakFollowUpSchema = z.object({
  date: sstDateSchema,
  data: z.array(
    z.object({
      employee: sstRefSchema,
      absent: z.boolean(),
      programmed: countSchema,
      counted: countSchema,
    }),
  ),
});

export const voidBreakSchema = z.strictObject({
  reason: sstTextSchema(5, 300).describe('Por qué se anula; sin datos de salud'),
});

/** El registro de un mes terminado queda como evidencia de una actividad del plan anual. */
export const attachBreakEvidenceSchema = reportPeriodSchema.extend({
  done_on: sstDateSchema.describe('Fecha de realización de la actividad; nunca futura'),
  work_plan_item_id: sstIdSchema.describe(
    'Actividad pendiente del plan; su versión va en If-Match',
  ),
});

export type AttachBreakEvidence = z.infer<typeof attachBreakEvidenceSchema>;
export type BreakStep = z.infer<typeof breakStepSchema>;
export type SaveBreakMaterial = z.infer<typeof saveBreakMaterialSchema>;
export type BreakMaterial = z.infer<typeof breakMaterialSchema>;
export type ManagedBreakMaterial = z.infer<typeof managedBreakMaterialSchema>;
export type CreateBreakProgram = z.infer<typeof createBreakProgramSchema>;
export type BreakProgram = z.infer<typeof breakProgramSchema>;
export type OwnBreak = z.infer<typeof ownBreakSchema>;
export type MyBreaks = z.infer<typeof myBreaksSchema>;
export type RecordBreak = z.infer<typeof recordBreakSchema>;
export type OwnBreakAdjustment = z.infer<typeof ownBreakAdjustmentResponseSchema>['data'];
export type BreakAdjustment = z.infer<typeof breakAdjustmentSchema>;
export type BreakFigures = z.infer<typeof breakFiguresSchema>;
export type BreakDayFigures = z.infer<typeof breakDayFiguresSchema>;
export type BreakSummary = z.infer<typeof breakSummarySchema>;
export type BreakRecord = z.infer<typeof breakRecordSchema>;
export type BreakFollowUp = z.infer<typeof breakFollowUpSchema>;
