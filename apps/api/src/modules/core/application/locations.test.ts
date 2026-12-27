import { describe, expect, it } from 'vitest';

import { municipalityListResponseSchema, neighborhoodListResponseSchema } from '@arza/contracts';

import { municipalityList, neighborhoodList, placeName } from './locations.js';

describe('banco de ubicaciones', () => {
  it('trae los 33 departamentos y los 1.122 municipios, sin códigos repetidos', () => {
    const list = municipalityListResponseSchema.parse(municipalityList());
    const codes = list.departments.flatMap((d) => d.municipalities.map((m) => m.code));
    expect(list.departments).toHaveLength(33);
    expect(new Set(codes).size).toBe(1122);
    expect(codes.every((code) => /^\d{5}$/.test(code))).toBe(true);
  });

  it('nombra el lugar con su departamento, menos Bogotá', () => {
    expect(placeName('08001')).toBe('Barranquilla, Atlántico');
    expect(placeName('11001')).toMatch(/^Bogotá, D\.\s?C\.$/);
    expect(placeName('99999')).toBeUndefined();
  });

  it('Barranquilla y Bogotá traen localidades con sus barrios', () => {
    for (const [code, zone] of [
      ['08001', 'Riomar'],
      ['11001', 'Usaquén'],
    ] as const) {
      const { data } = neighborhoodListResponseSchema.parse(neighborhoodList(code));
      expect(data?.division).toBe('Localidad');
      const found = data?.zones.find((item) => item.name === zone);
      expect(found?.neighborhoods.length).toBeGreaterThan(5);
    }
  });

  it('todo barrio pertenece a un municipio del DANE y tiene nombre', () => {
    const codes = municipalityList().departments.flatMap((d) => d.municipalities);
    const lists = codes.flatMap(({ code }) => neighborhoodList(code).data ?? []);
    expect(lists).toHaveLength(11);
    const names = lists.flatMap((list) => list.zones.flatMap((zone) => zone.neighborhoods));
    expect(names.every((name) => name.trim() !== '' && name.length <= 120)).toBe(true);
  });

  it('sin lista publicada responde vacío; un código inventado no existe', () => {
    expect(neighborhoodList('05002').data).toBeNull();
    expect(() => neighborhoodList('99999')).toThrow();
  });
});
