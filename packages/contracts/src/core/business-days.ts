// Días hábiles (numeral 13.2): los días del horario laboral que no son festivos. Gobiernan los
// plazos de PQRSF, de las consultas de titulares y de los acuerdos de servicio. Es la única cuenta:
// la usan la API, con los festivos de la base, y la vitrina, con el ejemplo de su país.

const DAY_MS = 24 * 60 * 60 * 1000;

function midnightUtc(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function addDays(date: string, days: number): string {
  return new Date(midnightUtc(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Día de la semana ISO: 1 lunes … 7 domingo. */
export function isoWeekday(date: string): number {
  const day = midnightUtc(date).getUTCDay();
  return day === 0 ? 7 : day;
}

export interface WorkCalendar {
  /** Días laborales de la semana: 1 lunes … 7 domingo. */
  readonly workdays: ReadonlySet<number>;
  /** Festivos, como AAAA-MM-DD. */
  readonly holidays: ReadonlySet<string>;
}

export function isBusinessDay(date: string, calendar: WorkCalendar): boolean {
  return calendar.workdays.has(isoWeekday(date)) && !calendar.holidays.has(date);
}

/**
 * Fecha en que se cumple un plazo de `days` días hábiles contados desde el día siguiente a
 * `from`: radicado el viernes, «1 día hábil» vence el lunes (o el martes si el lunes es festivo).
 */
export function addBusinessDays(from: string, days: number, calendar: WorkCalendar): string {
  if (calendar.workdays.size === 0) throw new Error('El horario laboral no tiene días.');
  let date = from;
  let counted = 0;
  while (counted < days) {
    date = addDays(date, 1);
    if (isBusinessDay(date, calendar)) counted += 1;
  }
  return date;
}
