import { expect, it } from 'vitest';

import { annualStart } from './annual-parameters.js';

it.each([
  ['2026-12-14', null],
  ['2026-12-15', '2027-01-01'],
  ['2026-12-31', '2027-01-01'],
  ['2027-01-01', '2027-01-01'],
  ['2027-01-31', '2027-01-01'],
  ['2027-02-01', null],
])('el %s se recuerda el 1 de enero %s', (today, start) => {
  expect(annualStart(today)).toBe(start);
});
