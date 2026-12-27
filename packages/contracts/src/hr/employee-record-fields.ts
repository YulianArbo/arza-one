import { z } from 'zod';

// Piezas comunes de los esquemas de la ficha del colaborador (B52).

export const idSchema = z.uuid();
export const dateSchema = z.iso.date();
export const text = (min: number, max: number): z.ZodString => z.string().trim().min(min).max(max);
export const optional = (max: number): z.ZodDefault<z.ZodNullable<z.ZodString>> =>
  text(1, max).nullable().default(null);
export const fileId = idSchema
  .nullable()
  .default(null)
  .describe('Soporte ya revisado por el antivirus');

export function enumOf<T extends Record<string, unknown>>(
  labels: T,
): z.ZodEnum<{ [K in keyof T & string]: K }> {
  const keys = Object.keys(labels) as (keyof T & string)[];
  return z.enum(
    Object.fromEntries(keys.map((key) => [key, key])) as { [K in keyof T & string]: K },
  );
}
