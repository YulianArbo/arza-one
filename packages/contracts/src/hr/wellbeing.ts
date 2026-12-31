import { z } from 'zod';

import { ANNOUNCEMENT_STATUSES } from '../core/announcements.js';

import { attendanceSchema, trainingStatusSchema } from './development.js';

// Cartelera de bienestar (B53, paso 3). Es interna y pide sesión. Talento humano publica con
// vigencia de una fecha a otra; una actividad con inscripción es una formación de clase
// «bienestar» (código FOR) y conserva su lista de asistencia. Nunca lleva datos de una persona.

const idSchema = z.uuid();
const dateSchema = z.iso.date();
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);

export const wellbeingUrlSchema = z
  .url({ protocol: /^https$/u, error: 'Escriba el enlace completo, que empiece por https://' })
  .max(500);

/** Cupos: null si no hay límite. */
export const seatsSchema = z
  .number()
  .int('Escriba los cupos con un número entero.')
  .min(1, 'Deje al menos un cupo.')
  .max(5000, 'Son máximo 5.000 cupos.')
  .nullable()
  .default(null);

export const BOARD_POST_KINDS = {
  activity: 'Actividad',
  benefit: 'Beneficio',
  notice: 'Aviso',
  campaign: 'Campaña',
} as const;
export type BoardPostKind = keyof typeof BOARD_POST_KINDS;
export const boardPostKindSchema = z.enum(['activity', 'benefit', 'notice', 'campaign']);

/** Los mismos estados de los comunicados: programado, vigente, vencido y terminado a mano. */
export const boardPostStatusSchema = z.enum(
  Object.keys(ANNOUNCEMENT_STATUSES) as (keyof typeof ANNOUNCEMENT_STATUSES)[],
);

const activityInputSchema = z.strictObject({
  scheduled_on: dateSchema,
  hours: z
    .number()
    .multipleOf(0.25, 'Escriba las horas en cuartos de hora.')
    .positive('Escriba la duración.')
    .max(200, 'Son máximo 200 horas.'),
  place: textSchema(3, 200),
  seats: seatsSchema,
});

export const saveBoardPostSchema = z
  .strictObject({
    kind: boardPostKindSchema,
    title: textSchema(3, 100),
    body: textSchema(3, 2000).describe('Sin datos personales, de salud ni de clientes'),
    starts_on: dateSchema.describe('Primer día en que se ve (hora de Colombia)'),
    ends_on: dateSchema.describe('Último día en que se ve (hora de Colombia)'),
    link_url: wellbeingUrlSchema.nullable().default(null),
    image_file_id: idSchema.nullable().default(null).describe('Imagen ya revisada'),
    activity: activityInputSchema
      .nullable()
      .default(null)
      .describe('Fecha, lugar y cupos si la gente se inscribe con «Asistiré»'),
  })
  .refine((input) => input.ends_on >= input.starts_on, {
    path: ['ends_on'],
    message: 'La fecha de fin debe ser igual o posterior a la de inicio.',
  })
  .refine((input) => input.activity === null || input.kind === 'activity', {
    path: ['activity'],
    message: 'Solo una publicación de clase Actividad lleva inscripción.',
  });

export const pinBoardPostSchema = z.strictObject({ pinned: z.boolean() });

const activityFields = {
  id: idSchema,
  scheduled_on: dateSchema,
  hours: z.number(),
  place: z.string(),
  seats: z.number().int().nullable(),
  status: trainingStatusSchema,
};

const boardPostFields = {
  id: idSchema,
  kind: boardPostKindSchema,
  title: z.string(),
  body: z.string(),
  starts_on: dateSchema,
  ends_on: dateSchema,
  pinned: z.boolean(),
  link_url: z.string().nullable(),
};

/** Lo que ve el colaborador: cuántos cupos quedan y si va, sin nombres de otras personas. */
export const ownActivitySchema = z.object({
  ...activityFields,
  title: z.string(),
  seats_left: z.number().int().nonnegative().nullable().describe('null si no hay límite'),
  joined: z.boolean(),
  can_change: z.boolean().describe('Todavía puede inscribirse o cancelar'),
  attended: z.boolean().nullable(),
});
export const ownActivityListResponseSchema = z.object({ data: z.array(ownActivitySchema) });

export const boardPostSchema = z.object({
  ...boardPostFields,
  has_image: z.boolean(),
  activity: ownActivitySchema.nullable(),
});
export const boardPostListResponseSchema = z.object({ data: z.array(boardPostSchema) });

/** Lo que ve Talento humano, con la lista de asistencia de la actividad. */
export const managedBoardPostSchema = z.object({
  ...boardPostFields,
  image_file_id: idSchema.nullable(),
  status: boardPostStatusSchema,
  activity: z
    .object({
      ...activityFields,
      code: z.string(),
      taken_seats: z.number().int().nonnegative(),
      attendees: z.array(attendanceSchema),
      version: z.number().int().positive().describe('Versión de la formación'),
    })
    .nullable(),
  version: z.number().int().positive(),
});
export const managedBoardPostListResponseSchema = z.object({
  data: z.array(managedBoardPostSchema),
});

export type SaveBoardPost = z.infer<typeof saveBoardPostSchema>;
export type BoardActivityInput = z.infer<typeof activityInputSchema>;
export type BoardPost = z.infer<typeof boardPostSchema>;
export type OwnActivity = z.infer<typeof ownActivitySchema>;
export type ManagedBoardPost = z.infer<typeof managedBoardPostSchema>;
