import * as contracts from '@arza/contracts';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

// Al cargar el proveedor de la API quedan puestos los mensajes para toda la web.
import '../api/api-provider';

function messageOf(schema: z.ZodType, value: unknown): string | undefined {
  return schema.safeParse(value).error?.issues[0]?.message;
}

const CASES: readonly (readonly [string, z.ZodType, unknown, string])[] = [
  ['texto vacío', z.string().min(3), '  ', 'Este dato es obligatorio.'],
  ['dato ausente', z.string(), undefined, 'Este dato es obligatorio.'],
  ['número sin escribir', z.number(), Number.NaN, 'Este dato es obligatorio.'],
  ['fecha vacía', z.iso.date(), '', 'Este dato es obligatorio.'],
  ['texto corto', z.string().min(3), 'ab', 'Escriba al menos 3 caracteres.'],
  ['texto largo', z.string().max(3), 'abcd', 'Escriba máximo 3 caracteres.'],
  ['no es número', z.number(), 'x', 'Escriba un número.'],
  ['no es entero', z.int(), 1.5, 'Escriba un número entero.'],
  ['número bajo', z.number().min(1), 0, 'Escriba un número mayor o igual que 1.'],
  ['número no positivo', z.number().positive(), 0, 'Escriba un número mayor que 0.'],
  ['número alto', z.number().max(5), 6, 'Escriba un número menor o igual que 5.'],
  ['número en el límite', z.number().lt(5), 5, 'Escriba un número menor que 5.'],
  ['lista vacía', z.array(z.string()).min(1), [], 'Agregue al menos uno.'],
  ['lista corta', z.array(z.string()).min(2), ['a'], 'Agregue al menos 2.'],
  ['lista larga', z.array(z.string()).max(1), ['a', 'b'], 'Agregue máximo 1.'],
  ['opción', z.enum(['a', 'b']), '', 'Seleccione una opción.'],
  ['valor único', z.literal(true), false, 'Revise este dato.'],
  ['registro sin elegir', z.uuid(), 'x', 'Seleccione una opción.'],
  ['fecha', z.iso.date(), '2026-13-40', 'Escriba una fecha válida.'],
  ['correo', z.email(), 'x', 'Escriba un correo válido, por ejemplo nombre@empresa.com.'],
  ['formato', z.string().regex(/^\d+$/u), 'x', 'Revise el formato de este dato.'],
  ['formato sin frase propia', z.ipv4(), 'x', 'Revise este dato.'],
  ['tipo sin frase propia', z.boolean(), 'x', 'Revise este dato.'],
  ['fecha de calendario baja', z.date().min(new Date(5)), new Date(1), 'Revise este dato.'],
  ['fecha de calendario alta', z.date().max(new Date(5)), new Date(9), 'Revise este dato.'],
  ['dato de más', z.strictObject({}), { extra: 1 }, 'Revise este dato.'],
];

const SAMPLES = ['', undefined, null, 'x', 'x'.repeat(9000), -5, 1.234, [], Number.NaN];

/** Mensajes que da un contrato al llenar todos sus campos con cada valor de muestra. */
function messagesOf(schema: z.ZodObject): string[] {
  return SAMPLES.flatMap((sample) => {
    const value = Object.fromEntries(Object.keys(schema.shape).map((key) => [key, sample]));
    return schema.safeParse(value).error?.issues.map((issue) => issue.message) ?? [];
  });
}

describe('mensajes de validación', () => {
  it.each(CASES)('%s', (_name, schema, value, expected) => {
    expect(messageOf(schema, value)).toBe(expected);
  });

  it('el mensaje escrito en el contrato tiene prioridad', () => {
    expect(messageOf(z.string().min(3, 'Escriba el título.'), '')).toBe('Escriba el título.');
  });

  it('ningún contrato de la plataforma responde en inglés ni con términos técnicos', () => {
    const technical = /Invalid|Too (small|big)|Unrecognized|expected|se esperaba/u;
    const schemas = Object.values<unknown>(contracts).filter(
      (item): item is z.ZodObject => item instanceof z.ZodObject,
    );
    expect(schemas.length).toBeGreaterThan(500);
    const wrong = schemas.flatMap(messagesOf).filter((message) => technical.test(message));
    expect([...new Set(wrong)]).toEqual([]);
  });
});
