import type { TaxParameterSummary } from '@arza/contracts';
import { expect, it } from 'vitest';

import { formatTaxValue, typedValue } from './tax-parameter-data';
import {
  createBody,
  kindOf,
  NEW_PARAMETER,
  problemsOf,
  type TaxValues,
} from './tax-parameter-values';

// Valores del formulario de parámetros tributarios y laborales (B52, etapa 5).

const VALUES: TaxValues = {
  key: NEW_PARAMETER,
  newKey: ' prueba_uno ',
  label: ' Parámetro ficticio ',
  group: 'withholding',
  unit: 'percent',
  annual: false,
  rate: '2,5',
  validFrom: '2099-01-01',
  legalBasis: 'Norma ficticia, artículo 1',
  tentative: false,
};
const VAT: TaxParameterSummary = {
  key: 'IVA_GENERAL',
  label: 'IVA general',
  group: 'vat',
  unit: 'percent',
  annual: false,
  current: null,
  scheduled: null,
  pending: [],
};

it('un parámetro nuevo lleva su nombre y su unidad; uno conocido usa los suyos', () => {
  expect(createBody(VALUES, 'percent')).toMatchObject({
    key: 'PRUEBA_UNO',
    label: 'Parámetro ficticio',
    unit: 'percent',
    rate: '2.5',
  });
  const known = { ...VALUES, key: VAT.key, unit: 'cop' as const };
  expect(createBody(known, 'percent')).toMatchObject({ key: 'IVA_GENERAL', label: null });
  expect(createBody(known, 'percent')).not.toHaveProperty('unit');
  expect(kindOf(known, [VAT])).toEqual({ group: 'vat', unit: 'percent' });
  expect(kindOf(VALUES, [VAT])).toEqual({ group: 'withholding', unit: 'percent' });
});

it('dice qué corregir en cada campo', () => {
  expect(problemsOf(VALUES, [VAT], false)).toEqual({});
  const wrong = { ...VALUES, newKey: '1', label: '', rate: 'x', validFrom: '', legalBasis: '' };
  expect(Object.keys(problemsOf(wrong, [VAT], false)).sort()).toEqual([
    'key',
    'label',
    'legal_basis',
    'rate',
    'valid_from',
  ]);
  expect(problemsOf({ ...VALUES, rate: '101' }, [VAT], false)).toEqual({
    rate: 'La tarifa no puede pasar de 100 %.',
  });
});

it('el IVA no rige hacia atrás, pero corregir un valor no cambia su fecha', () => {
  const past = { ...VALUES, key: VAT.key, rate: '19', validFrom: '2020-01-01' };
  expect(problemsOf(past, [VAT], false)).toEqual({
    valid_from: 'El IVA debe regir desde hoy o más adelante.',
  });
  expect(problemsOf(past, [VAT], true)).toEqual({});
});

it('en pesos el punto separa los miles; en lo demás, la coma es decimal', () => {
  expect(typedValue('cop', ' 1.927.746,50 ')).toBe('1927746.50');
  expect(typedValue('per_thousand', '9,66')).toBe('9.66');
  expect(formatTaxValue('per_thousand', '9.66')).toBe('9,66 por mil');
  expect(formatTaxValue('uvt', '2')).toBe('2 UVT');
  expect(formatTaxValue('percent', '19')).toBe('19 %');
});
