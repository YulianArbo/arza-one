import { addBusinessDays, addDays, isBusinessDay, isoWeekday } from '@arza/contracts';
import type { JSX } from 'react';

import type { CountryRules } from './country-data';

// Calendario del ejemplo de plazos (vitrina «Retícula viva», 12/2026).

type DayKind = 'filed' | 'counts' | 'holiday' | 'due' | 'rest';

export interface CalendarDay {
  readonly date: string;
  readonly day: number;
  readonly kind: DayKind;
}

/** Los días del mes del ejemplo y qué pasa en cada uno. */
export function exampleDays({ calendar, example }: CountryRules): CalendarDay[] {
  const due = addBusinessDays(example.filed, example.days, calendar);
  const kindOf = (date: string): DayKind => {
    if (date === example.filed) return 'filed';
    if (date === due) return 'due';
    if (calendar.holidays.has(date)) return 'holiday';
    const within = date > example.filed && date < due;
    return within && isBusinessDay(date, calendar) ? 'counts' : 'rest';
  };
  const days: CalendarDay[] = [];
  let date = `${example.month}-01`;
  while (date.startsWith(example.month)) {
    days.push({ date, day: Number(date.slice(-2)), kind: kindOf(date) });
    date = addDays(date, 1);
  }
  return days;
}

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

const LEGEND: readonly { readonly kind: DayKind; readonly label: string }[] = [
  { kind: 'filed', label: 'Radicada' },
  { kind: 'counts', label: 'Día hábil que cuenta' },
  { kind: 'holiday', label: 'Festivo' },
  { kind: 'due', label: 'Vence' },
];

/** Decorativo para los lectores de pantalla: el párrafo de la tarjeta dice lo mismo. */
export function CountryCalendar({ rules }: { readonly rules: CountryRules }): JSX.Element {
  const days = exampleDays(rules);
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="site-calendar site-num">
        {WEEK.map((day, index) => (
          <b key={`${day}${String(index)}`} className="font-medium text-muted-foreground">
            {day}
          </b>
        ))}
        {days.map(({ date, day, kind }) => (
          <span
            key={date}
            data-day={kind}
            style={day === 1 ? { gridColumnStart: isoWeekday(date) } : undefined}
          >
            {day}
          </span>
        ))}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]">
        {LEGEND.map(({ kind, label }) => (
          <span key={kind} className="inline-flex items-center gap-1.5">
            <i data-day={kind} className="site-swatch" />
            {label}
          </span>
        ))}
      </p>
    </div>
  );
}
