import { describe, expect, it } from 'vitest';

import { addMonths, mergeNeeds, standingOf } from './ppe-status.js';

describe('estado del EPP por cargo', () => {
  it('suma meses y se queda en el último día de un mes corto', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('une el mismo elemento de dos cargos con la cantidad mayor y la renovación más frecuente', () => {
    const merged = mergeNeeds([
      { item: 'GUANTES', quantity: 1, renewalMonths: 6 },
      { item: 'GUANTES', quantity: 2, renewalMonths: 3 },
      { item: 'GAFAS', quantity: 1, renewalMonths: null },
      { item: 'GAFAS', quantity: 1, renewalMonths: 12 },
    ]);
    expect(merged).toEqual([
      { item: 'GUANTES', quantity: 2, renewalMonths: 3 },
      { item: 'GAFAS', quantity: 1, renewalMonths: 12 },
    ]);
  });

  it('marca pendiente, entregado o por renovar según la última entrega', () => {
    const need = { item: 'BOTAS', quantity: 1, renewalMonths: 6 };
    expect(standingOf(need, null, '2026-12-10').state).toBe('pending');
    expect(standingOf(need, '2026-07-01', '2026-12-10')).toMatchObject({
      renewOn: '2027-01-01',
      state: 'delivered',
    });
    expect(standingOf(need, '2026-06-10', '2026-12-10').state).toBe('renew');
    const once = { item: 'CASCO', quantity: 1, renewalMonths: null };
    expect(standingOf(once, '2020-01-01', '2026-12-10')).toMatchObject({
      renewOn: null,
      state: 'delivered',
    });
  });
});
