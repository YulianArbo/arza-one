import { describe, expect, it } from 'vitest';

import { breakCompliance, programOn, type ComplianceInput } from './break-compliance.js';

// Enero de 2027: el lunes 11 es festivo (Reyes). El programa pide dos pausas de lunes a viernes.

const WEEK = [1, 2, 3, 4, 5];
const TWO_A_DAY = { validFrom: '2027-01-01', pausesPerDay: 2, days: WEEK };

function input(changes: Partial<ComplianceInput> = {}): ComplianceInput {
  return {
    programs: [TWO_A_DAY],
    calendar: { workdays: new Set(WEEK), holidays: new Set(['2027-01-01', '2027-01-11']) },
    people: [
      { id: 'ana', hiredOn: '2026-01-01', leftOn: null },
      { id: 'luis', hiredOn: '2026-01-01', leftOn: null },
    ],
    absences: new Map(),
    breaks: [],
    ...changes,
  };
}

const pause = (employeeId: string, date: string) => ({ employeeId, date });

describe('cumplimiento de las pausas activas', () => {
  it('suma lo que cuenta con tope por persona y día', () => {
    const day = '2027-01-04';
    const breaks = [pause('ana', day), pause('ana', day), pause('ana', day), pause('luis', day)];
    expect(breakCompliance(input({ breaks }), day, day).total).toEqual({
      programmed: 4,
      done: 3,
      percent: 75,
      people: 2,
      participants: 2,
    });
  });

  it('un festivo y un fin de semana no programan ni suman, y sin nada programado no hay cifra', () => {
    const breaks = [pause('ana', '2027-01-11')];
    const { total } = breakCompliance(input({ breaks }), '2027-01-09', '2027-01-11');
    expect(total).toEqual({ programmed: 0, done: 0, percent: null, people: 0, participants: 0 });
  });

  it('un día ausente no entra, aunque la persona haya hecho una pausa', () => {
    const absences = new Map([['ana', new Set(['2027-01-05'])]]);
    const breaks = [pause('ana', '2027-01-05'), pause('luis', '2027-01-05')];
    const { days, total } = breakCompliance(
      input({ absences, breaks }),
      '2027-01-04',
      '2027-01-05',
    );
    expect(days.map(({ programmed, done }) => [programmed, done])).toEqual([
      [4, 0],
      [2, 1],
    ]);
    expect(total.percent).toBe(16);
  });
});

describe('personas y programas que cambian en el mes', () => {
  it('quien ingresa o se retira a mitad de mes solo cuenta mientras trabaja', () => {
    const people = [
      { id: 'ana', hiredOn: '2027-01-06', leftOn: null },
      { id: 'luis', hiredOn: '2026-01-01', leftOn: '2027-01-06' },
    ];
    const { days } = breakCompliance(input({ people }), '2027-01-05', '2027-01-07');
    expect(days.map(({ people: expected }) => expected)).toEqual([1, 2, 1]);
  });

  it('cada día se mide con el programa que regía ese día', () => {
    const programs = [TWO_A_DAY, { validFrom: '2027-01-06', pausesPerDay: 1, days: [1, 3, 5] }];
    const { days } = breakCompliance(input({ programs }), '2027-01-05', '2027-01-08');
    expect(days.map(({ programmed }) => programmed)).toEqual([4, 2, 0, 2]);
  });

  it('antes del primer programa no hay nada programado', () => {
    expect(programOn([TWO_A_DAY], '2026-12-31')).toBeNull();
    expect(breakCompliance(input(), '2026-12-30', '2026-12-31').total.percent).toBeNull();
  });
});
