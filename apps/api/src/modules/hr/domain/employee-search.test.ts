import { describe, expect, it } from 'vitest';

import { matchesEmployee } from './employee-search.js';

const PERSON = { firstName: 'María José', lastName: 'Núñez Peña', idNumber: '1020304050' };

describe('búsqueda de colaboradores', () => {
  it.each(['1020304050', '1.020.304.050', 'maria nunez', 'PEÑA María', 'jose nuñez pena'])(
    'encuentra «%s»',
    (query) => {
      expect(matchesEmployee(PERSON, query)).toBe(true);
    },
  );

  it.each(['102030405', 'María José', 'Núñez Peña', 'mar nun', 'María Pérez', 'María Núñez Pérez'])(
    'no encuentra «%s»',
    (query) => {
      expect(matchesEmployee(PERSON, query)).toBe(false);
    },
  );

  it('una persona sin documento no aparece por documento', () => {
    expect(matchesEmployee({ ...PERSON, idNumber: null }, '1020304050')).toBe(false);
  });
});
