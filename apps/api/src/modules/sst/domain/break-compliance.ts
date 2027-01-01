import type { BreakDayFigures, BreakFigures } from '@arza/contracts';

import { addDays, isBusinessDay, isoWeekday, type WorkCalendar } from '../../core/index.js';

// Cumplimiento de las pausas activas (B53): pausas que cuentan, con tope por persona y día, sobre
// las programadas. Cada día se mide con el programa que regía ese día. No se programan pausas en un
// festivo, un día no laboral, un día fuera del programa, ni a quien estaba ausente.

export interface ProgramVersion {
  /** Primer día en que rige, AAAA-MM-DD. */
  readonly validFrom: string;
  readonly pausesPerDay: number;
  readonly days: readonly number[];
}

interface BreakPerson {
  readonly id: string;
  readonly hiredOn: string;
  readonly leftOn: string | null;
}

export interface ComplianceInput {
  readonly programs: readonly ProgramVersion[];
  readonly calendar: WorkCalendar;
  readonly people: readonly BreakPerson[];
  readonly absences: ReadonlyMap<string, ReadonlySet<string>>;
  /** Pausas que cuentan: una entrada por pausa. */
  readonly breaks: readonly { readonly employeeId: string; readonly date: string }[];
}

/** El programa que rige ese día: el último que empezó en esa fecha o antes. */
export function programOn<T extends { readonly validFrom: string }>(
  programs: readonly T[],
  date: string,
): T | null {
  return programs.reduce<T | null>(
    (found, item) =>
      item.validFrom <= date && (found === null || item.validFrom > found.validFrom) ? item : found,
    null,
  );
}

/** Pausas programadas ese día para quien trabaja: cero en un día sin programa o no hábil. */
export function pausesProgrammedOn(
  programs: readonly ProgramVersion[],
  calendar: WorkCalendar,
  date: string,
): number {
  const program = programOn(programs, date);
  if (program === null || !isBusinessDay(date, calendar)) return 0;
  return program.days.includes(isoWeekday(date)) ? program.pausesPerDay : 0;
}

/** Porcentaje entero hacia abajo; null si no había nada programado. */
function percentOf(done: number, programmed: number): number | null {
  return programmed === 0 ? null : Math.floor((done * 100) / programmed);
}

function worksOn(person: BreakPerson, date: string): boolean {
  return person.hiredOn <= date && (person.leftOn === null || person.leftOn >= date);
}

/** Cuántas pausas que cuentan hizo cada persona cada día, con la llave «persona:fecha». */
function countByPersonDay(breaks: ComplianceInput['breaks']): Map<string, number> {
  const counted = new Map<string, number>();
  for (const { employeeId, date } of breaks) {
    const key = `${employeeId}:${date}`;
    counted.set(key, (counted.get(key) ?? 0) + 1);
  }
  return counted;
}

interface DayDetail {
  readonly figures: BreakDayFigures;
  readonly expected: readonly string[];
  readonly participants: readonly string[];
}

function dayDetail(
  input: ComplianceInput,
  counted: ReadonlyMap<string, number>,
  date: string,
): DayDetail {
  const perPerson = pausesProgrammedOn(input.programs, input.calendar, date);
  const expected =
    perPerson === 0
      ? []
      : input.people
          .filter((person) => worksOn(person, date) && !input.absences.get(person.id)?.has(date))
          .map(({ id }) => id);
  const countOf = (id: string) => counted.get(`${id}:${date}`) ?? 0;
  const participants = expected.filter((id) => countOf(id) > 0);
  const programmed = expected.length * perPerson;
  const done = participants.reduce((sum, id) => sum + Math.min(countOf(id), perPerson), 0);
  const people = expected.length;
  const figures = { date, programmed, done, percent: percentOf(done, programmed), people };
  return { figures: { ...figures, participants: participants.length }, expected, participants };
}

/** Las cifras de cada día entre las dos fechas y su total. */
export function breakCompliance(
  input: ComplianceInput,
  from: string,
  to: string,
): { readonly days: BreakDayFigures[]; readonly total: BreakFigures } {
  const counted = countByPersonDay(input.breaks);
  const details: DayDetail[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    details.push(dayDetail(input, counted, date));
  }
  const days = details.map(({ figures }) => figures);
  const programmed = days.reduce((sum, day) => sum + day.programmed, 0);
  const done = days.reduce((sum, day) => sum + day.done, 0);
  const total = {
    programmed,
    done,
    percent: percentOf(done, programmed),
    people: new Set(details.flatMap(({ expected }) => expected)).size,
    participants: new Set(details.flatMap(({ participants }) => participants)).size,
  };
  return { days, total };
}
