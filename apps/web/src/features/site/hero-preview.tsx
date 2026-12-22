import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { AppFrame } from './app-frame';

// Vista de ARZA ONE en la portada (vitrina inmersiva, E2, 12/2026): la pantalla «Su jornada»
// dibujada con HTML y CSS dentro del marco de la aplicación. Datos de ejemplo, sin controles.

const MENU = [
  'Su jornada',
  'Documentos',
  'Proyectos',
  'Comercial',
  'Talento humano',
  'Contratos',
  'Calidad',
] as const;

const FIGURES = [
  { label: 'Proyectos en curso', value: '3', note: '1 vence esta semana' },
  { label: 'Documentos por revisar', value: '2', note: 'Manual de calidad' },
  { label: 'Aprobaciones', value: '1', note: 'Orden de compra' },
  { label: 'PQRSF abiertas', value: '4', note: 'Plazo en días hábiles' },
] as const;

/** Tareas cerradas por día en la semana de ejemplo, como alto relativo de cada barra. */
const BARS = [34, 52, 44, 66, 58, 80, 94] as const;

const PENDING = [
  { label: 'Firmar contrato de soporte', area: 'Contratos', status: 'Hoy', tone: 'warning' },
  {
    label: 'Aprobar procedimiento de compras',
    area: 'Documentos',
    status: 'Por aprobar',
    tone: 'info',
  },
  {
    label: 'Responder petición radicada',
    area: 'PQRSF',
    status: '3 días hábiles',
    tone: 'neutral',
  },
  { label: 'Cerrar acta de entrega', area: 'Proyectos', status: 'Lista', tone: 'success' },
] as const;

function Figures(): JSX.Element {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {FIGURES.map((figure) => (
        <li key={figure.label} className="flex flex-col gap-1 rounded-xl border bg-background p-3">
          <span className="text-xs text-muted-foreground">{figure.label}</span>
          <span className="font-heading text-2xl font-bold tracking-tight">{figure.value}</span>
          <span className="truncate text-xs text-muted-foreground">{figure.note}</span>
        </li>
      ))}
    </ul>
  );
}

function Week(): JSX.Element {
  return (
    <div className="hidden flex-col gap-3 rounded-xl border bg-background p-4 md:flex">
      <span className="text-xs font-medium">Tareas cerradas esta semana</span>
      <div className="flex h-28 items-end gap-2">
        {BARS.map((height, index) => (
          <span
            key={String(index)}
            style={{
              height: `${String(height)}%`,
              animationDelay: `${String(500 + index * 70)}ms`,
            }}
            className={`site-bar flex-1 rounded-sm ${index === BARS.length - 1 ? 'bg-action' : 'bg-primary/30'}`}
          />
        ))}
      </div>
    </div>
  );
}

function Pending(): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border bg-background">
      <span className="border-b px-4 py-2.5 text-xs font-medium">Pendientes de hoy</span>
      <ul className="divide-y">
        {PENDING.map((row) => (
          <li
            key={row.label}
            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
          >
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{row.label}</span>
              <span className="text-xs text-muted-foreground">{row.area}</span>
            </span>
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
    <AppFrame label="ARZA ONE con datos de ejemplo" screen="Su jornada" menu={MENU} active={0}>
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <p className="font-heading text-lg font-semibold">Buenos días, Laura</p>
        <Figures />
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <Week />
          <Pending />
        </div>
      </div>
    </AppFrame>
  );
}
