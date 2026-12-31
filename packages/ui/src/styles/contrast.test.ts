import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// Contraste AA (4,5:1) de cada par de color del estilo «Franja», leído de los propios estilos.

const css = ['tokens.css', 'modules.css']
  .map((file) => readFileSync(join(import.meta.dirname, file), 'utf8'))
  .join('\n')
  .replaceAll(/\/\*[\s\S]*?\*\//gu, '');

const TOKENS = new Map(
  [...css.matchAll(/(--[\w-]+):\s*([^;]+);/gu)].map(([, name = '', value = '']) => [name, value]),
);

type Mode = 'light' | 'dark';

/** Valor final de un token en un modo; `scope` son las variables del módulo. */
function resolve(value: string, mode: Mode, scope: ReadonlyMap<string, string>): string {
  const text = value.trim();
  const pair = /^light-dark\(([^,]+),([^)]+)\)$/u.exec(text);
  if (pair) return resolve((mode === 'light' ? pair[1] : pair[2]) ?? '', mode, scope);
  const name = /^var\((--[\w-]+)\)$/u.exec(text)?.[1];
  if (name === undefined) return text;
  const next = scope.get(name) ?? TOKENS.get(name);
  if (next === undefined) throw new Error(`Falta el token ${name}`);
  return resolve(next, mode, scope);
}

function channels(hex: string): number[] {
  if (!/^#[\da-f]{6}$/iu.test(hex)) throw new Error(`Color no válido: ${hex}`);
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
}

function luminance(rgb: readonly number[]): number {
  const [r = 0, g = 0, b = 0] = rgb.map((value) => {
    const part = value / 255;
    return part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: readonly number[], b: readonly number[]): number {
  const [high = 0, low = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const PROGRESS_OPACITY = 0.3;

/** Reglas [data-module…] en orden: las variables que ve cada módulo. */
const RULES = [...css.matchAll(/([^{}]*\[data-module[^{}]*)\{([^{}]*)\}/gu)].map(
  ([, selector = '', body = '']) => ({
    modules: [...selector.matchAll(/data-module='([\w-]+)'/gu)].map((match) => match[1] ?? ''),
    variables: [...body.matchAll(/(--[\w-]+):\s*([^;]+);/gu)].map(
      ([, name = '', value = '']) => [name, value] as const,
    ),
  }),
);

function scopeOf(module: string): ReadonlyMap<string, string> {
  return new Map(
    RULES.filter(({ modules }) => modules.length === 0 || modules.includes(module)).flatMap(
      ({ variables }) => variables,
    ),
  );
}

const MODULES = ['inicio', ...new Set(RULES.flatMap(({ modules }) => modules))];
const PAIRS = [
  ['--module-foreground', '--module', '--module-progress'],
  ['--module-stripe-foreground', '--module-stripe', '--module-stripe-progress'],
  ['--on-color', '--action', null],
  ['--on-color', '--approve', '--night'],
  ['--on-color', '--reject', '--night'],
  ['--on-color', '--night', '--approve'],
  ['--on-color', '--night', '--reject'],
  ['--foreground', '--card', null],
  ['--foreground', '--background', null],
] as const;

function lowest(module: string, mode: Mode, [text, fill, layer]: (typeof PAIRS)[number]): number {
  const scope = scopeOf(module);
  const color = (name: string): number[] => channels(resolve(`var(${name})`, mode, scope));
  const base = color(fill);
  if (layer === null) return contrast(color(text), base);
  const over = color(layer);
  const mixed = base.map(
    (value, index) => value * (1 - PROGRESS_OPACITY) + (over[index] ?? 0) * PROGRESS_OPACITY,
  );
  return Math.min(contrast(color(text), base), contrast(color(text), mixed));
}

describe('contraste de los colores de módulo', () => {
  it('lee los módulos del menú, los de fuera y las nueve secciones del portal', () => {
    expect(MODULES.length).toBeGreaterThanOrEqual(33);
    expect(MODULES.filter((module) => module.startsWith('portal-'))).toHaveLength(9);
  });

  it.each(['light', 'dark'] as const)('todos los pares cumplen 4,5:1 en modo %s', (mode) => {
    const failing = MODULES.flatMap((module) =>
      PAIRS.filter((pair) => lowest(module, mode, pair) < 4.5).map(
        (pair) => `${module}: ${pair.join(' / ')} ${lowest(module, mode, pair).toFixed(2)}`,
      ),
    );
    expect(failing).toEqual([]);
  });
});
