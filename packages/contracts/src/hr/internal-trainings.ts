import { z } from 'zod';

import { trainingHoursSchema } from './development.js';
import { hrRefSchema } from './selection.js';
import { wellbeingUrlSchema } from './wellbeing.js';

// Capacitaciones internas (B53, paso 5). Un jefe capacita a su línea según el organigrama; Calidad,
// SST, Talento humano y Dirección, a toda la empresa. El alcance lo calcula siempre el servidor.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const countSchema = z.number().int().nonnegative();
const versionSchema = z.number().int().positive();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Sin estas preguntas no se publica. */
export const MIN_TRAINING_QUESTIONS = 5;
export const MAX_TRAINING_MATERIALS = 20;

export const TRAINING_AUDIENCES = {
  direct: 'Mi equipo directo',
  team: 'Todo mi equipo',
  area: 'Un área de mi equipo',
  people: 'Personas que escoja',
  company: 'Toda la compañía',
} as const;
export const trainingAudienceSchema = z.enum(['direct', 'team', 'area', 'people', 'company']);

export const TRAINING_MODALITIES = {
  self_paced: 'Cada quien, a su ritmo',
  scheduled: 'Con fecha y hora',
} as const;
export const trainingModalitySchema = z.enum(['self_paced', 'scheduled']);

export const INTERNAL_TRAINING_STAGES = {
  draft: 'Borrador',
  published: 'Publicada',
  closed: 'Cerrada',
  cancelled: 'Cancelada',
} as const;
export const internalTrainingStageSchema = z.enum(['draft', 'published', 'closed', 'cancelled']);

/** Cómo va cada persona. */
export const TRAINING_PROGRESS = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  approved: 'Aprobada',
  not_completed: 'Sin terminar',
} as const;
export const trainingProgressSchema = z.enum([
  'pending',
  'in_progress',
  'approved',
  'not_completed',
]);

/** De dónde le llega a la persona. */
export const TRAINING_SOURCES = {
  company: 'Toda la compañía',
  line: 'Su gerencia',
  manager: 'Su jefe inmediato',
} as const;
export const trainingSourceSchema = z.enum(['company', 'line', 'manager']);

// Lo que se carga --------------------------------------------------------------------------------

const percentSchema = z.number().int().min(1).max(100);

export const quizRulesSchema = z.strictObject({
  pass_score: percentSchema.describe('Nota para aprobar, en porcentaje'),
  max_attempts: z.number().int().min(1).max(20).nullable().describe('null si no tienen límite'),
  time_limit_minutes: z.number().int().min(1).max(480).nullable().describe('null sin límite'),
  shuffle: z.boolean().describe('Cambia el orden para cada persona'),
  show_answers: z.boolean().describe('Muestra las correctas cuando corresponda'),
  adherence_goal: percentSchema.describe('Meta del promedio del grupo'),
});

/** Valores iniciales aprobados (D10); cada quien los cambia al cargarla. */
export const DEFAULT_QUIZ_RULES: z.infer<typeof quizRulesSchema> = {
  pass_score: 80,
  max_attempts: 2,
  time_limit_minutes: null,
  shuffle: true,
  show_answers: true,
  adherence_goal: 80,
};

const scheduleFields = {
  modality: trainingModalitySchema,
  due_on: dateSchema.nullable().default(null).describe('Plazo, si es a su ritmo'),
  scheduled_on: dateSchema.nullable().default(null).describe('Día de la sesión, si tiene fecha'),
  start_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/u, 'Escriba la hora como 14:30.')
    .nullable()
    .default(null)
    .describe('Hora de Colombia'),
  place: textSchema(3, 200).nullable().default(null),
  meeting_url: wellbeingUrlSchema.nullable().default(null),
};

interface ScheduleInput {
  readonly modality: 'self_paced' | 'scheduled';
  readonly due_on: string | null;
  readonly scheduled_on: string | null;
  readonly start_time: string | null;
  readonly place: string | null;
  readonly meeting_url: string | null;
}

function scheduleProblem(input: ScheduleInput): { path: string; message: string } | null {
  const session = [input.scheduled_on, input.start_time, input.place, input.meeting_url];
  if (input.modality === 'self_paced') {
    if (input.due_on === null) return { path: 'due_on', message: 'Escriba el plazo.' };
    if (session.every((value) => value === null)) return null;
    return { path: 'modality', message: 'A su ritmo lleva plazo, no fecha, hora ni lugar.' };
  }
  if (input.due_on !== null) {
    return { path: 'due_on', message: 'Con fecha y hora no lleva plazo.' };
  }
  if (input.scheduled_on === null) {
    return { path: 'scheduled_on', message: 'Escriba la fecha de la sesión.' };
  }
  if (input.start_time === null) return { path: 'start_time', message: 'Escriba la hora.' };
  if (input.place !== null || input.meeting_url !== null) return null;
  return { path: 'place', message: 'Escriba el lugar o el enlace de la reunión.' };
}

export const saveInternalTrainingSchema = z
  .strictObject({
    title: textSchema(3, 200),
    objective: textSchema(3, 2000).describe('De qué trata; sin datos de clientes ni de otra área'),
    audience: trainingAudienceSchema,
    area_id: idSchema.nullable().default(null).describe('El área, si va a una sola'),
    employee_ids: z
      .array(idSchema)
      .max(500)
      .refine((ids) => new Set(ids).size === ids.length, 'Hay personas repetidas.')
      .default([]),
    hours: trainingHoursSchema,
    mandatory: z.boolean(),
    counts_for_sst: z.boolean().default(false).describe('Cuenta como formación de SST'),
    ...scheduleFields,
    quiz: quizRulesSchema.default(DEFAULT_QUIZ_RULES),
  })
  .superRefine((input, context) => {
    const add = (path: string, message: string): void => {
      context.addIssue({ code: 'custom', path: [path], message });
    };
    const hasArea = input.area_id !== null;
    const hasPeople = input.employee_ids.length > 0;
    if (input.audience === 'area' && !hasArea) add('area_id', 'Escoja el área.');
    if (input.audience !== 'area' && hasArea) {
      add('area_id', 'El área solo va si la capacitación es para un área.');
    }
    if (input.audience === 'people' && !hasPeople) {
      add('employee_ids', 'Escoja al menos una persona.');
    }
    if (input.audience !== 'people' && hasPeople) {
      add('employee_ids', 'Las personas solo van si la capacitación es para personas escogidas.');
    }
  })
  .superRefine((input, context) => {
    const problem = scheduleProblem(input);
    if (problem === null) return;
    context.addIssue({ code: 'custom', path: [problem.path], message: problem.message });
  });

export const addTrainingMaterialSchema = z
  .strictObject({
    title: textSchema(3, 150),
    file_id: idSchema.nullable().default(null).describe('PDF, imagen, Word o Excel ya revisado'),
    url: wellbeingUrlSchema.nullable().default(null).describe('Video u otra página, por https'),
  })
  .refine((input) => (input.file_id === null) !== (input.url === null), {
    path: ['file_id'],
    message: 'Adjunte un archivo o escriba un enlace, uno de los dos.',
  });

export const recordSessionAttendanceSchema = z.strictObject({
  evidence_file_id: z
    .uuid('Adjunte el soporte de la sesión.')
    .describe('Lista firmada, acta o foto: PDF o imagen'),
  attendance: z
    .array(z.strictObject({ employee_id: idSchema, attended: z.boolean() }))
    .min(1)
    .max(500)
    .refine(
      (rows) => new Set(rows.map(({ employee_id }) => employee_id)).size === rows.length,
      'Hay personas repetidas.',
    ),
});

// A quién le puede llegar ------------------------------------------------------------------------

export const trainingAudienceOptionsSchema = z.object({
  direct: countSchema.nullable().describe('Personas del equipo directo; null si no tiene equipo'),
  team: countSchema.nullable().describe('Personas en todos los niveles; null si no tiene equipo'),
  company: countSchema.nullable().describe('Personas de la empresa; null si no tiene el permiso'),
  areas: z.array(z.object({ id: idSchema, name: z.string(), people: countSchema })),
  people: z.array(
    z.object({ id: idSchema, name: z.string(), position: z.string(), area: z.string() }),
  ),
  empty_areas: z
    .array(z.string())
    .describe('Áreas que dirige, o de la empresa, sin ningún cargo: nadie de ahí la recibe'),
});

// Lo que ve quien la carga -----------------------------------------------------------------------

export const trainingMaterialSchema = z.object({
  id: idSchema,
  title: z.string(),
  kind: z.enum(['file', 'link']),
  mime_type: z.string().nullable(),
  url: z.string().nullable(),
  version: versionSchema,
});

/** Lo que ven quien la carga y quien la recibe. */
export const trainingCommonFields = {
  id: idSchema,
  code: z.string(),
  title: z.string(),
  objective: z.string(),
  hours: z.number(),
  modality: trainingModalitySchema,
  due_on: dateSchema.nullable(),
  scheduled_on: dateSchema.nullable(),
  start_time: z.string().nullable(),
  place: z.string().nullable(),
  meeting_url: z.string().nullable(),
  mandatory: z.boolean(),
  stage: internalTrainingStageSchema,
  owner: hrRefSchema,
  owner_position: z.string().nullable(),
};

export const internalTrainingSchema = z.object({
  ...trainingCommonFields,
  audience: trainingAudienceSchema,
  area: hrRefSchema.nullable(),
  counts_for_sst: z.boolean(),
  is_owner: z.boolean(),
  questions: countSchema,
  has_evidence: z.boolean(),
  cancel_reason: z.string().nullable(),
  last_reminded_on: dateSchema.nullable().describe('Último día en que se recordó; una vez al día'),
  figures: z.object({
    people: countSchema,
    approved: countSchema,
    in_progress: countSchema,
    pending: countSchema,
  }),
  version: versionSchema,
});
export const internalTrainingListResponseSchema = z.object({
  data: z.array(internalTrainingSchema),
});

export const trainingProgressFields = {
  status: trainingProgressSchema,
  score: countSchema.nullable().describe('Mejor nota, en porcentaje'),
  approved_at: z.iso.datetime().nullable(),
};

export const internalTrainingDetailSchema = internalTrainingSchema.extend({
  employee_ids: z.array(idSchema),
  quiz: quizRulesSchema,
  materials: z.array(trainingMaterialSchema),
  people: z.array(
    z.object({
      employee: hrRefSchema,
      position: z.string(),
      area: z.string(),
      attended: z.boolean().nullable(),
      opened_materials: countSchema,
      attempts: countSchema.describe('Intentos enviados'),
      can_grant_attempt: z.boolean().describe('Agotó los intentos y no ha aprobado'),
      ...trainingProgressFields,
    }),
  ),
});

/** Por persona: la línea del jefe, con lo suyo, lo de los jefes de su línea y lo general. */
export const trainingPeopleResponseSchema = z.object({
  data: z.array(
    z.object({
      employee: hrRefSchema,
      position: z.string(),
      area: z.string(),
      trainings: z.array(
        z.object({
          id: idSchema,
          title: z.string(),
          owner: hrRefSchema,
          status: trainingProgressSchema,
          score: countSchema.nullable().describe('null si la cargó otro jefe de la línea'),
        }),
      ),
    }),
  ),
});

/** Por área: el avance de lo que se publicó para toda la empresa. */
export const trainingAreasResponseSchema = z.object({
  data: z.array(
    z.object({
      area: hrRefSchema,
      people: countSchema,
      assigned: countSchema.describe('Suma de capacitaciones por persona'),
      approved: countSchema,
    }),
  ),
});

export type TrainingAudience = z.infer<typeof trainingAudienceSchema>;
export type TrainingProgress = z.infer<typeof trainingProgressSchema>;
export type TrainingSource = z.infer<typeof trainingSourceSchema>;
export type QuizRules = z.infer<typeof quizRulesSchema>;
export type SaveInternalTraining = z.infer<typeof saveInternalTrainingSchema>;
export type AddTrainingMaterial = z.infer<typeof addTrainingMaterialSchema>;
export type RecordSessionAttendance = z.infer<typeof recordSessionAttendanceSchema>;
export type TrainingAudienceOptions = z.infer<typeof trainingAudienceOptionsSchema>;
export type InternalTraining = z.infer<typeof internalTrainingSchema>;
export type InternalTrainingDetail = z.infer<typeof internalTrainingDetailSchema>;
export type TrainingPeople = z.infer<typeof trainingPeopleResponseSchema>['data'];
export type TrainingAreas = z.infer<typeof trainingAreasResponseSchema>['data'];
