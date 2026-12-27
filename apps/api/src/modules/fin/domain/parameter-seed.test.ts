import { taxKeySchema, taxValueProblem, taxValueSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { PARAMETER_SEED } from './parameter-seed.js';

it('cada valor inicial es válido, tiene su norma y sus fechas van en orden', () => {
  expect(new Set(PARAMETER_SEED.map((seed) => seed.key)).size).toBe(PARAMETER_SEED.length);
  for (const seed of PARAMETER_SEED) {
    expect(taxKeySchema.safeParse(seed.key).success, seed.key).toBe(true);
    const starts = seed.values.map((value) => value.from);
    expect(starts, seed.key).toEqual([...new Set(starts)].sort());
    for (const value of seed.values) {
      expect(taxValueSchema.safeParse(value.rate).success, seed.key).toBe(true);
      expect(taxValueProblem(seed.group, seed.unit, value.rate), seed.key).toBeNull();
      expect(value.basis.length, seed.key).toBeGreaterThan(4);
    }
  }
});

it('los valores que cambian cada año traen 2026 y 2027', () => {
  const annual = PARAMETER_SEED.filter((seed) => seed.annual === true);
  expect(annual.map((seed) => seed.key)).toEqual(['UVT', 'SALARIO_MINIMO', 'AUXILIO_TRANSPORTE']);
  for (const seed of annual) {
    expect(seed.values.map((value) => value.from)).toEqual(['2026-01-01', '2027-01-01']);
  }
});
