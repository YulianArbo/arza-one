import { expect, it } from 'vitest';

import { signedOnTexts } from './signed-on.js';

it('separa la fecha de la firma en día, mes en letras y año', () => {
  expect(signedOnTexts('2027-01-05')).toEqual({
    firma_dia: '5',
    firma_mes: 'enero',
    firma_anio: '2027',
  });
});
