import { describe, expect, it } from 'vitest';

import {
  FILE_ITEMS,
  FILE_ITEM_PLACES,
  fileItemCodeSchema,
  reviewFileSupportSchema,
  updateFileEntrySchema,
  updatePositionFileRequirementsSchema,
  withdrawFileSupportSchema,
} from './employee-file.js';

// B51, E3: la lista oficial RE-GTH-002 y las reglas de sus solicitudes.

describe('lista de chequeo RE-GTH-002', () => {
  it('tiene los 19 ítems numerados en orden y los complementarios sin número', () => {
    const numbers = Object.values(FILE_ITEM_PLACES)
      .map(({ number }) => number)
      .filter((number): number is number => number !== null);
    expect(numbers).toEqual(Array.from({ length: 19 }, (_, index) => index + 1));
    expect(FILE_ITEM_PLACES.data_authorization).toEqual({
      number: null,
      section: 'complementary',
    });
    expect(Object.keys(FILE_ITEMS)).toHaveLength(22);
  });

  it('acepta los soportes adicionales con el código de la lista de la empresa', () => {
    expect(fileItemCodeSchema.safeParse('TARJETA_PROFESIONAL').success).toBe(true);
    expect(fileItemCodeSchema.safeParse('rut').success).toBe(true);
    expect(fileItemCodeSchema.safeParse('otro_item').success).toBe(false);
  });
});

describe('reglas de las solicitudes de la historia laboral', () => {
  it('«No aplica» exige justificación', () => {
    expect(updateFileEntrySchema.safeParse({ status: 'not_applicable' }).success).toBe(false);
    const justified = { status: 'not_applicable', note: 'Colaborador extranjero sin RUT' };
    expect(updateFileEntrySchema.safeParse(justified).success).toBe(true);
  });

  it('rechazar exige motivo; recibir no', () => {
    expect(reviewFileSupportSchema.safeParse({ decision: 'rejected' }).success).toBe(false);
    const rejected = { decision: 'rejected', reason: 'Documento ilegible' };
    expect(reviewFileSupportSchema.safeParse(rejected).success).toBe(true);
    expect(reviewFileSupportSchema.parse({ decision: 'received' }).reason).toBeNull();
  });

  it('retirar un soporte exige un motivo de al menos 10 caracteres', () => {
    expect(withdrawFileSupportSchema.safeParse({ reason: 'Error' }).success).toBe(false);
    const reason = { reason: 'Se adjuntó a otra persona' };
    expect(withdrawFileSupportSchema.safeParse(reason).success).toBe(true);
  });

  it('el cargo no marca como «No aplica» los ítems de la vinculación ni repite ítems', () => {
    const contract = { item: 'signed_contract', justification: 'No se requiere' };
    const rut = { item: 'rut', justification: 'No se requiere' };
    const parse = (input: unknown) => updatePositionFileRequirementsSchema.safeParse(input);
    expect(parse({ not_applicable: [contract], additional: [] }).success).toBe(false);
    expect(parse({ not_applicable: [rut, rut], additional: [] }).success).toBe(false);
    expect(parse({ not_applicable: [rut], additional: ['LICENCIA'] }).success).toBe(true);
  });
});
