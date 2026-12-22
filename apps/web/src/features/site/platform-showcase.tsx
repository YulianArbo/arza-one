'use client';

import { Badge, Button, cn } from '@arza/ui';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type JSX, type RefObject } from 'react';

import { AppFrame } from './app-frame';
import { MORE_MODULES, SHOWCASE_TASKS, type ShowcaseTask } from './showcase-content';
import { quoteHref } from './site-content';

// Plataforma ARZA ONE por capítulos (vitrina inmersiva, E2, 12/2026): en escritorio cada tarea es
// un capítulo que pasa con el desplazamiento mientras la vista de la plataforma queda fija al lado
// y muestra la tarea que se lee. En pantallas angostas cada capítulo trae su propia vista. Sin
// JavaScript o mientras carga se ve la primera tarea; nada queda oculto.

const MENU: readonly string[] = SHOWCASE_TASKS.map((task) => task.label);

function TaskScreen(props: { readonly task: ShowcaseTask; readonly index: number }): JSX.Element {
  const { task } = props;
  return (
    <AppFrame
      label={`${task.label}: ${task.view}, con datos de ejemplo`}
      screen={task.view}
      menu={MENU}
      active={props.index}
    >
      <div key={task.key} className="flex flex-col gap-4 p-4 animate-swap sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-heading text-lg font-semibold">{task.view}</p>
          <span className="hidden items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs text-muted-foreground min-[30rem]:flex">
            <Search className="size-3.5" />
            Buscar
          </span>
        </div>
        <ul className="divide-y rounded-xl border bg-background">
          {task.rows.map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm"
            >
              <span className="min-w-0 break-words">{row.label}</span>
              <Badge tone={row.tone} className="shrink-0">
                {row.status}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {task.rows.length} registros · actualizado hoy
        </p>
      </div>
    </AppFrame>
  );
}

/** Sigue qué capítulo de la lista está en el centro de la pantalla. */
function useActiveChapter(): {
  readonly active: number;
  readonly list: RefObject<HTMLOListElement | null>;
} {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    const chapters = list.current?.querySelectorAll<HTMLElement>(':scope > li') ?? [];
    if (typeof IntersectionObserver === 'undefined' || chapters.length === 0) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number(entry.target.getAttribute('data-index')));
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const chapter of chapters) observer.observe(chapter);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { active, list };
}

function Intro(): JSX.Element {
  return (
    <div className="flex flex-col gap-5 lg:max-w-3xl [--ring:var(--brand-accent)]">
      <h2 id="plataforma-titulo" className="text-title">
        Explore ARZA ONE por tarea
      </h2>
      <p className="text-lg text-brand-panel-muted">
        Cada área trabaja en su módulo, con permisos por cargo y trazabilidad completa. Y además:{' '}
        {MORE_MODULES.join(', ')}.
      </p>
      <Button
        asChild
        variant="outline"
        className="site-press self-start rounded-full border-brand-panel-muted/50 bg-transparent text-brand-panel-foreground hover:bg-white/10"
      >
        <Link href={quoteHref('saas')}>Solicitar una presentación</Link>
      </Button>
    </div>
  );
}

function Chapter(props: {
  readonly task: ShowcaseTask;
  readonly index: number;
  readonly current: boolean;
}): JSX.Element {
  return (
    <li
      data-index={props.index}
      aria-current={props.current ? 'step' : undefined}
      className="flex flex-col gap-6 lg:min-h-[46vh] lg:justify-center"
    >
      <div className="flex flex-col gap-3">
        <h3
          className={cn(
            'text-section transition-colors duration-300',
            props.current ? 'lg:text-brand-panel-foreground' : 'lg:text-brand-panel-muted',
          )}
        >
          {props.task.title}
        </h3>
        <p className="max-w-md text-brand-panel-muted">{props.task.text}</p>
      </div>
      <div className="lg:hidden">
        <TaskScreen task={props.task} index={props.index} />
      </div>
    </li>
  );
}

export function PlatformShowcase(): JSX.Element {
  const { active, list } = useActiveChapter();
  const current = SHOWCASE_TASKS[active] ?? SHOWCASE_TASKS[0];
  return (
    <section
      aria-labelledby="plataforma-titulo"
      id="plataforma"
      className="site-band relative overflow-x-clip border-b bg-brand-panel text-brand-panel-foreground"
    >
      <div className="site-frame flex flex-col gap-12 py-20 sm:py-28">
        <Intro />
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
          <ol ref={list} className="flex min-w-0 flex-col gap-14 lg:gap-0">
            {SHOWCASE_TASKS.map((task, index) => (
              <Chapter key={task.key} task={task} index={index} current={index === active} />
            ))}
          </ol>
          <div className="hidden lg:block">
            <div className="site-stage sticky top-[max(calc(var(--site-header-height,4.5rem)+2rem),calc(50vh-13rem))]">
              {current === undefined ? null : <TaskScreen task={current} index={active} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
