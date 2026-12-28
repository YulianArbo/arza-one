import { describe, expect, it } from 'vitest';

import { REFERENCE_LISTS, referenceListResponseSchema } from '@arza/contracts';

import { searchReferenceList } from './reference-lists.js';

describe('listas oficiales para sugerir', () => {
  it('encuentra el SENA, una universidad y un colegio con su municipio', () => {
    expect(searchReferenceList('institutions', 'sena').data).toContain(
      'SERVICIO NACIONAL DE APRENDIZAJE-SENA',
    );
    expect(searchReferenceList('institutions', 'universidad de antioquia').data[0]).toBe(
      'UNIVERSIDAD DE ANTIOQUIA',
    );
    expect(searchReferenceList('institutions', 'general santander soacha').data).toEqual([
      'INSTITUCION EDUCATIVA GENERAL SANTANDER (Soacha, Cundinamarca)',
    ]);
  });

  it('busca sin tildes y ofrece las dos formas del cargo', () => {
    expect(searchReferenceList('programs', 'bachiller academico').data).toContain(
      'BACHILLER ACADÉMICO',
    );
    expect(searchReferenceList('occupations', 'abogada').data[0]).toBe('Abogada');
    expect(searchReferenceList('occupations', 'abogado').data[0]).toBe('Abogado');
  });

  it('responde hasta 50, con su fuente, y vacío si no hay coincidencia', () => {
    for (const list of REFERENCE_LISTS) {
      const found = referenceListResponseSchema.parse(searchReferenceList(list, 'en'));
      expect(found.data).toHaveLength(50);
      expect(found.sources.length).toBeGreaterThan(0);
      expect(searchReferenceList(list, 'zzqx').data).toEqual([]);
    }
  });
});
