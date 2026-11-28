import { describe, expect, it } from 'vitest';

import { nameWithNumber, numberThenName } from './account-number';

describe('número de cuenta junto al nombre (B49)', () => {
  it('lo pone después del nombre en listas y fichas', () => {
    expect(nameWithNumber('Ana Pérez', 'U-0007')).toBe('Ana Pérez · U-0007');
  });

  it('lo pone antes del nombre en la auditoría', () => {
    expect(numberThenName('C-0012', 'Luis Gómez')).toBe('C-0012 Luis Gómez');
  });

  it('sin número deja solo el nombre', () => {
    expect(nameWithNumber('Servicio', null)).toBe('Servicio');
    expect(numberThenName(null, 'Servicio')).toBe('Servicio');
  });
});
