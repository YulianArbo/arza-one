import { Badge } from '@arza/ui';
import type { JSX } from 'react';

// Vista ilustrativa de ARZA ONE en la portada (ajuste de la vitrina, 12/2026). Dibujada con HTML y
// CSS, sin imágenes; los datos son de ejemplo y nada en ella es un control activo, así que el
// dibujo se oculta a los lectores de pantalla y la figura se describe con su título.

const MENU = ['Su jornada', 'Proyectos', 'Documentos', 'Comercial', 'Aprobaciones'] as const;

/** Tareas cerradas por día en la semana de ejemplo, como alto relativo de cada barra. */
const BARS = [
  { day: 'lunes', height: 34 },
  { day: 'martes', height: 52 },
  { day: 'miércoles', height: 44 },
  { day: 'jueves', height: 66 },
  { day: 'viernes', height: 58 },
  { day: 'sábado', height: 80 },
  { day: 'hoy', height: 94 },
] as const;

const ROWS = [
  { label: 'Proyectos', status: '3 en curso', tone: 'info' },
  { label: 'Documentos', status: '2 por revisar', tone: 'warning' },
  { label: 'Aprobaciones', status: '1 pendiente', tone: 'neutral' },
] as const;

function PreviewMenu(): JSX.Element {
  return (
    <ul className="hidden w-32 shrink-0 flex-col gap-1 border-r p-3 text-xs text-muted-foreground min-[30rem]:flex">
      {MENU.map((item, index) => (
        <li
          key={item}
          className={
            index === 0 ? 'rounded-md bg-muted px-2 py-1.5 font-medium text-primary' : 'px-2 py-1.5'
          }
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function PreviewBody(): JSX.Element {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
      <p className="font-heading text-base font-semibold text-foreground">Su jornada</p>
      <div className="flex h-16 items-end gap-1.5 border-b pb-2">
        {BARS.map((bar) => (
          <span
            key={bar.day}
            style={{ height: `${String(bar.height)}%` }}
            className={`flex-1 rounded-sm animate-grow ${bar.day === 'hoy' ? 'bg-action' : 'bg-primary/40'}`}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {ROWS.map((row) => (
          <li
            key={row.label}
            className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm"
          >
            <span className="truncate">{row.label}</span>
            <Badge tone={row.tone} className="shrink-0">
              {row.status}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HeroPreview(): JSX.Element {
  return (
    <figure
      aria-labelledby="vista-ilustrativa"
      className="overflow-hidden rounded-xl border bg-card animate-enter"
    >
      <figcaption className="flex items-center justify-between gap-3 border-b px-4 py-3 text-sm">
        <span className="font-semibold">ARZA ONE</span>
        <span id="vista-ilustrativa" className="text-xs text-muted-foreground">
          Vista ilustrativa con datos de ejemplo
        </span>
      </figcaption>
      <div aria-hidden="true" className="flex">
        <PreviewMenu />
        <PreviewBody />
      </div>
    </figure>
  );
}
