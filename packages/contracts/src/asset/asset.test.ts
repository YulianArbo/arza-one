import { describe, expect, it } from 'vitest';

import {
  assignAssetSchema,
  completeMaintenanceSchema,
  retireAssetSchema,
  saveAssetSchema,
} from './assets.js';
import { fullMonthsBetween, straightLineDepreciation } from './book.js';

const ID = '0195f3a2-7c41-7b9e-9d2a-3f4e5a6b7c8d';

const LAPTOP = { cost: '3600000.00', purchaseDate: '2026-01-15', usefulLifeMonths: 36 };

describe('depreciación informativa de activos B34', () => {
  it('cuenta meses completos desde la compra', () => {
    expect(fullMonthsBetween('2026-01-15', '2026-01-31')).toBe(0);
    expect(fullMonthsBetween('2026-01-15', '2026-02-14')).toBe(0);
    expect(fullMonthsBetween('2026-01-15', '2026-02-15')).toBe(1);
    expect(fullMonthsBetween('2026-01-15', '2027-01-15')).toBe(12);
    expect(fullMonthsBetween('2026-01-15', '2025-12-01')).toBe(0);
  });

  it('reparte el costo por igual en la vida útil', () => {
    expect(straightLineDepreciation(LAPTOP, '2026-10-15')).toEqual({
      accumulated: '900000.00',
      bookValue: '2700000.00',
    });
  });

  it('no deprecia antes de un mes ni más que el costo', () => {
    expect(straightLineDepreciation(LAPTOP, '2026-01-20').accumulated).toBe('0.00');
    expect(straightLineDepreciation(LAPTOP, '2040-01-01')).toEqual({
      accumulated: '3600000.00',
      bookValue: '0.00',
    });
  });

  it('conserva los centavos cuando la división no es exacta', () => {
    const odd = { cost: '1000.00', purchaseDate: '2026-01-01', usefulLifeMonths: 3 };
    expect(straightLineDepreciation(odd, '2026-02-01')).toEqual({
      accumulated: '333.33',
      bookValue: '666.67',
    });
  });
});

describe('formularios de activos B34', () => {
  const valid = {
    name: 'Portátil de desarrollo',
    category: 'computer',
    purchase_date: '2026-01-15',
    cost: '3600000',
    useful_life_months: 36,
  };

  it('acepta un activo sin serie ni ubicación y rechaza una vida útil de cero', () => {
    expect(saveAssetSchema.parse(valid)).toMatchObject({ serial: null, location: null });
    expect(saveAssetSchema.safeParse({ ...valid, useful_life_months: 0 }).success).toBe(false);
    expect(saveAssetSchema.safeParse({ ...valid, category: 'vehicle' }).success).toBe(false);
    expect(saveAssetSchema.safeParse({ ...valid, cost: '-1' }).success).toBe(false);
  });

  it('exige a quién se asigna, motivo de baja y costo del mantenimiento', () => {
    expect(assignAssetSchema.safeParse({ assigned_on: '2026-11-12' }).success).toBe(false);
    expect(assignAssetSchema.parse({ user_id: ID, assigned_on: '2026-11-12' }).message).toBeNull();
    const retire = { retired_on: '2026-11-12', reason: 'damage', note: 'Pantalla rota' };
    expect(retireAssetSchema.safeParse(retire).success).toBe(true);
    expect(retireAssetSchema.safeParse({ ...retire, reason: 'gift' }).success).toBe(false);
    expect(completeMaintenanceSchema.safeParse({ done_on: '2026-11-12' }).success).toBe(false);
  });
});
