import { describe, expect, it } from 'vitest';

import { activeMinutes, isExpired, minutesBefore, pausedSecondsAt } from './break-clock.js';

const START = new Date('2027-01-04T14:00:00.000Z');
const after = (seconds: number) => new Date(START.getTime() + seconds * 1000);

describe('reloj de la pausa activa', () => {
  it('cuenta minutos completos', () => {
    const run = { startedAt: START, pausedAt: null, pausedSeconds: 0 };
    expect(activeMinutes(run, after(299))).toBe(4);
    expect(activeMinutes(run, after(300))).toBe(5);
  });

  it('lo que estuvo detenido no suma, tampoco la detención en curso', () => {
    const run = { startedAt: START, pausedAt: after(600), pausedSeconds: 60 };
    expect(pausedSecondsAt(run, after(720))).toBe(180);
    expect(activeMinutes(run, after(720))).toBe(9);
  });

  it('se descarta después de una hora', () => {
    expect(isExpired({ startedAt: START }, after(3600))).toBe(false);
    expect(isExpired({ startedAt: START }, after(3601))).toBe(true);
  });

  it('calcula hacia atrás cuándo empezó', () => {
    expect(minutesBefore(after(300), 5)).toEqual(START);
  });
});
