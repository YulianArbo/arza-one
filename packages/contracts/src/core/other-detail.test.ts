import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { checkLocation, locationFields } from './locations.js';
import { checkOther, otherDetailSchema, requireNoteForOther } from './other-detail.js';

const choice = z
  .strictObject({ kind: z.string(), other_detail: otherDetailSchema })
  .superRefine(checkOther('kind', 'other'));
const reason = z
  .strictObject({ reason: z.string(), note: z.string().nullable().default(null) })
  .superRefine(requireNoteForOther('reason', 'OTHER'));
const place = z.strictObject(locationFields).superRefine(checkLocation);

describe('«Otro, ¿cuál?»', () => {
  it('exige el detalle con «Otro» y lo rechaza con las demás opciones', () => {
    expect(choice.safeParse({ kind: 'other', other_detail: 'Feria' }).success).toBe(true);
    expect(choice.safeParse({ kind: 'email' }).success).toBe(true);
    expect(choice.safeParse({ kind: 'other' }).error?.issues[0]?.path).toEqual(['other_detail']);
    expect(choice.safeParse({ kind: 'other', other_detail: '  ' }).success).toBe(false);
    expect(choice.safeParse({ kind: 'email', other_detail: 'Feria' }).success).toBe(false);
  });

  it('exige la nota solo con el motivo «Otro»', () => {
    expect(reason.safeParse({ reason: 'OTHER' }).success).toBe(false);
    expect(reason.safeParse({ reason: 'OTHER', note: 'Se mudó' }).success).toBe(true);
    expect(reason.safeParse({ reason: 'PRICE' }).success).toBe(true);
  });
});

describe('ubicación', () => {
  it('acepta barrio o vereda, no los dos, y solo códigos de cinco números', () => {
    expect(place.safeParse({ municipality_code: '08001', neighborhood: 'Boston' }).success).toBe(
      true,
    );
    expect(place.safeParse({ rural_area: 'El Salado' }).success).toBe(true);
    expect(place.safeParse({ neighborhood: 'Boston', rural_area: 'El Salado' }).success).toBe(
      false,
    );
    expect(place.safeParse({ municipality_code: '8001' }).success).toBe(false);
  });
});
