import { expect, it } from 'vitest';

import { SHOULDERS, STANDING } from './break-fixtures';
import { clockText, elapsedSeconds, formatSuggested, nextMaterial, stepAt } from './break-time';
import { previousMonth } from './sst-breaks-evidence';

const START = '2026-12-30T15:00:00.000Z';
const at = (seconds: number) => Date.parse(START) + seconds * 1000;

it('el reloj cuenta desde la hora del servidor y no suma lo que estuvo detenido', () => {
  const run = { started_at: START, paused_at: null, paused_seconds: 0 };
  expect(elapsedSeconds(run, at(90))).toBe(90);
  expect(elapsedSeconds({ ...run, paused_seconds: 30 }, at(90))).toBe(60);
  const paused = { ...run, paused_at: new Date(at(40)).toISOString() };
  expect(elapsedSeconds(paused, at(900))).toBe(40);
  expect(elapsedSeconds(run, at(-5))).toBe(0);
  expect(clockText(245)).toBe('4:05');
});

it('reparte el tiempo por igual entre los pasos', () => {
  expect([0, 149, 150, 300, 999].map((elapsed) => stepAt(elapsed, 300, 2))).toEqual([
    0, 0, 1, 1, 1,
  ]);
  expect(stepAt(10, 300, 0)).toBe(0);
});

it('abre la rutina que asignó SST y, si no hay, va rotando el material', () => {
  const materials = [SHOULDERS, STANDING];
  expect(nextMaterial(STANDING, materials, 0)).toBe(STANDING);
  expect(nextMaterial(null, materials, 1)).toBe(STANDING);
  expect(nextMaterial(null, materials, 2)).toBe(SHOULDERS);
  expect(nextMaterial(null, [], 0)).toBeUndefined();
});

it('muestra las horas de 12 horas y el mes anterior, también en enero', () => {
  expect(formatSuggested('15:30')).toMatch(/^3:30\sp/u);
  expect(previousMonth('2027-01-04')).toBe('2026-12');
  expect(previousMonth('2026-12-31')).toBe('2026-11');
});
