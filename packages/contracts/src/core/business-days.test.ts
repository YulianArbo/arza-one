import { describe, expect, it } from 'vitest';

import { addBusinessDays, isBusinessDay, type WorkCalendar } from './business-days.js';

// Los veintidós casos con festivos de Colombia están en la API (core/domain/calendar.test.ts), que
// usa esta misma cuenta. Aquí, el ejemplo que publica la vitrina.

const JANUARY_2027: WorkCalendar = {
  workdays: new Set([1, 2, 3, 4, 5]),
  holidays: new Set(['2027-01-01', '2027-01-11']),
};

describe('días hábiles', () => {
  it('una petición del lunes 4 de enero de 2027 vence el 26: salta Reyes, corrido al 11', () => {
    expect(addBusinessDays('2027-01-04', 15, JANUARY_2027)).toBe('2027-01-26');
  });

  it('un festivo y un domingo no son hábiles', () => {
    expect(isBusinessDay('2027-01-11', JANUARY_2027)).toBe(false);
    expect(isBusinessDay('2027-01-10', JANUARY_2027)).toBe(false);
    expect(isBusinessDay('2027-01-12', JANUARY_2027)).toBe(true);
  });

  it('un horario sin días es un error, no un ciclo sin fin', () => {
    expect(() =>
      addBusinessDays('2027-01-04', 1, { ...JANUARY_2027, workdays: new Set() }),
    ).toThrow();
  });
});
