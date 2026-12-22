import { cn } from '@arza/ui';
import type { JSX } from 'react';

import { SiteArt, type SiteArtName } from './site-art';
import { SectionHeading } from './site-sections';

// «Hecha para trabajar en Colombia» (vitrina con material real, 12/2026): lo que ARZA ONE ya hace
// según la norma colombiana, con ilustraciones propias y un calendario real de días hábiles.

function ArtTile(props: {
  readonly art: SiteArtName;
  readonly title: string;
  readonly text: string;
  readonly className: string;
}): JSX.Element {
  return (
    <li
      className={cn(
        'site-tilt site-zoom site-reveal flex flex-col overflow-hidden rounded-2xl border bg-background',
        props.className,
      )}
    >
      <div className="relative min-h-64 flex-1 overflow-hidden sm:min-h-72">
        <SiteArt name={props.art} sizes="(min-width: 64rem) 58vw, 100vw" />
      </div>
      <div className="flex max-w-xl flex-col gap-2 p-6 sm:p-8">
        <h3 className="text-card-title font-semibold">{props.title}</h3>
        <p className="text-muted-foreground">{props.text}</p>
      </div>
    </li>
  );
}

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
/** Diciembre de 2026 empieza en martes; el 8 y el 25 son festivos en Colombia. */
const HOLIDAYS = new Set([8, 25]);
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
/** Plazo de ejemplo: empieza el viernes 4 y vence al tercer día hábil (el 8 no cuenta). */
const TERM = new Set([7, 9, 10]);

function dayStyle(day: number): string {
  if (TERM.has(day)) return 'bg-action text-action-foreground font-semibold';
  if (HOLIDAYS.has(day)) return 'text-destructive line-through';
  // Con el mes empezando en martes, los sábados caen en 5, 12… y los domingos en 6, 13…
  return day % 7 === 5 || day % 7 === 6 ? 'text-muted-foreground' : '';
}

function CalendarTile(): JSX.Element {
  return (
    <li className="site-tilt site-reveal flex flex-col justify-between gap-8 rounded-2xl border bg-card p-6 sm:p-8 lg:col-span-5">
      <div aria-hidden="true" className="flex flex-col gap-3">
        <p className="text-sm font-medium">Diciembre de 2026</p>
        <div className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
          {WEEK.map((day, index) => (
            <span key={`${day}${String(index)}`} className="py-1 text-xs text-muted-foreground">
              {day}
            </span>
          ))}
          <span />
          {DAYS.map((day) => (
            <span key={day} className={cn('rounded-md py-1.5', dayStyle(day))}>
              {day}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-card-title font-semibold">Plazos en días hábiles, con festivos</h3>
        <p className="text-muted-foreground">
          Un plazo de tres días hábiles que empieza el viernes 4 vence el jueves 10: el fin de
          semana y el festivo del 8 no cuentan.
        </p>
      </div>
    </li>
  );
}

export function ColombiaSection(): JSX.Element {
  return (
    <section
      aria-labelledby="colombia-titulo"
      id="colombia"
      className="border-t bg-card py-20 sm:py-28"
    >
      <div className="site-frame flex flex-col gap-12">
        <SectionHeading id="colombia-titulo" title="Hecha para trabajar en Colombia" />
        <ul className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          <ArtTile
            art="firma"
            title="Contratos con firma electrónica"
            text="Cada documento firmado lleva un código, y cualquier persona puede comprobar en este sitio que es el original."
            className="lg:col-span-7"
          />
          <CalendarTile />
          <ArtTile
            art="buzon"
            title="PQRSF con radicado y plazo"
            text="Cada petición, queja o reclamo recibe un número, un responsable y una fecha de respuesta."
            className="lg:col-span-5"
          />
          <ArtTile
            art="datos"
            title="Datos personales según la Ley 1581"
            text="Autorizaciones, avisos con versión y solicitudes de los titulares, con su respuesta y su plazo."
            className="lg:col-span-7"
          />
        </ul>
      </div>
    </section>
  );
}
