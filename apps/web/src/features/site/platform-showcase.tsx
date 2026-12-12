'use client';

import { Badge, Button, cn } from '@arza/ui';
import Link from 'next/link';
import { useRef, useState, type JSX, type KeyboardEvent } from 'react';

import { MORE_MODULES, SHOWCASE_TASKS, type ShowcaseTask } from './showcase-content';
import { quoteHref } from './site-content';
import { SectionHeading } from './site-sections';

// Explorador de ARZA ONE (B22A; ajuste de la vitrina, 12/2026): una tarea a la vez, con el patrón
// de pestañas de WAI-ARIA (flechas, Inicio y Fin; solo la pestaña activa entra con Tab). La franja
// va sobre el panel de marca, oscuro en los dos modos (tokens brand-panel); la vista de ejemplo
// sigue el modo elegido.

const MOVES: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

function tabClass(selected: boolean): string {
  return cn(
    'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors duration-200',
    selected
      ? 'border-brand-accent bg-brand-accent text-brand-navy'
      : 'border-brand-panel-muted/50 text-brand-panel-foreground hover:border-brand-accent',
  );
}

function TaskTabs(props: {
  readonly active: number;
  readonly onSelect: (index: number) => void;
}): JSX.Element {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const move = MOVES[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = move(props.active, SHOWCASE_TASKS.length);
    props.onSelect(next);
    buttons.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label="Tareas de ARZA ONE" className="flex flex-wrap gap-2">
      {SHOWCASE_TASKS.map((task, index) => (
        <button
          key={task.key}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          type="button"
          role="tab"
          id={`tarea-${task.key}`}
          aria-selected={index === props.active}
          aria-controls="tarea-panel"
          tabIndex={index === props.active ? 0 : -1}
          onKeyDown={onKeyDown}
          onClick={() => {
            props.onSelect(index);
          }}
          className={tabClass(index === props.active)}
        >
          {task.label}
        </button>
      ))}
    </div>
  );
}

function TaskPanel({ task }: { readonly task: ShowcaseTask }): JSX.Element {
  return (
    <div
      role="tabpanel"
      id="tarea-panel"
      aria-labelledby={`tarea-${task.key}`}
      className="flex flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground sm:p-6"
    >
      <div key={task.key} className="flex flex-col gap-4 animate-swap">
        <h3 className="text-card-title">{task.title}</h3>
        <p className="text-muted-foreground">{task.text}</p>
        <div className="overflow-hidden rounded-lg border bg-background">
          <p className="flex items-center justify-between gap-3 border-b px-4 py-2.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{task.view}</span>
            <span>Datos de ejemplo</span>
          </p>
          <ul className="divide-y">
            {task.rows.map((row) => (
              <li
                key={row.label}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <span className="min-w-0 break-words">{row.label}</span>
                <Badge tone={row.tone} className="shrink-0">
                  {row.status}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function PlatformShowcase(): JSX.Element {
  const [active, setActive] = useState(0);
  const task = SHOWCASE_TASKS[active] ?? SHOWCASE_TASKS[0];
  return (
    <section
      aria-labelledby="plataforma-titulo"
      id="plataforma"
      className="border-y bg-brand-panel text-brand-panel-foreground"
    >
      <div className="site-frame grid gap-10 py-16 sm:py-20 lg:grid-cols-[1fr_1.15fr] lg:items-start">
        <div className="flex flex-col gap-6 [--ring:var(--brand-accent)]">
          <SectionHeading
            onPanel
            id="plataforma-titulo"
            eyebrow="Plataforma ARZA ONE"
            title="Explore ARZA ONE por tarea"
          >
            <p className="text-brand-panel-muted">
              Elija una tarea y vea cómo se resuelve, con permisos por rol y trazabilidad completa.
            </p>
          </SectionHeading>
          <TaskTabs active={active} onSelect={setActive} />
          <p className="text-sm text-brand-panel-muted">Y además: {MORE_MODULES.join(', ')}.</p>
          <Button asChild variant="outline" className="self-start">
            <Link href={quoteHref('saas')}>Solicitar una presentación</Link>
          </Button>
        </div>
        {task === undefined ? null : <TaskPanel task={task} />}
      </div>
    </section>
  );
}
