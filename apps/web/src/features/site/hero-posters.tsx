'use client';

import { useRef, useState, type JSX, type PointerEvent } from 'react';

import { cssVars } from './css-vars';
import { POSTERS, type Poster } from './poster-content';
import { SiteIcon, type SiteIconName } from './site-icons';
import { useOnScreen } from './site-motion';
import { SitePhoto, SiteStripe } from './site-photo';
import { SiteAction } from './site-sections';
import { SiteTour } from './site-tour';

// Portada «cartelera» (vitrina «Retícula viva», 12/2026): cuatro afiches que se turnan cada 6,5 s
// con un barrido de derecha a izquierda. El turno lo marca la barra de tiempo: al llenarse pasa al
// siguiente. Se detiene con su botón, al enfocar dentro con el teclado, fuera de la pantalla y con
// movimiento reducido (site.css).

const SWIPE = 50;

type SlideState = 'on' | 'was' | 'off';

function Slide(props: {
  readonly poster: Poster;
  readonly index: number;
  readonly state: SlideState;
}): JSX.Element {
  const { poster, index, state } = props;
  const [first, second] = poster.actions;
  return (
    <article
      aria-label={`Afiche ${String(index + 1)} de ${String(POSTERS.length)}`}
      className="site-slide"
      data-state={state}
      inert={state !== 'on'}
      style={cssVars({ '--poster': poster.color })}
    >
      <SiteStripe colors={poster.stripe} />
      <div className="site-frame site-slide-body">
        <div className="site-slide-text">
          <h2>{poster.title}</h2>
          <p className="mt-6 mb-8 max-w-[32em] text-base text-white sm:text-lg">{poster.text}</p>
          <div className="flex flex-wrap gap-3">
            <SiteAction href={first.href} kind="white">
              {first.label}
            </SiteAction>
            <SiteAction href={second.href} kind="line">
              {second.label}
            </SiteAction>
          </div>
        </div>
        <div className="site-slide-photo">
          <SitePhoto
            name={poster.photo}
            sizes="(min-width: 56.25rem) 50vw, 100vw"
            first={index === 0}
          />
        </div>
      </div>
    </article>
  );
}

/** Qué afiche va, cuál acaba de salir y cómo se pasa de uno a otro. */
function usePosters() {
  const [shown, setShown] = useState({ now: 0, before: -1 });
  const start = useRef<number | null>(null);
  const go = (index: number): void => {
    const next = (index + POSTERS.length) % POSTERS.length;
    setShown(({ now, before }) => (next === now ? { now, before } : { now: next, before: now }));
  };
  const swipe = {
    onPointerDown: (event: PointerEvent): void => {
      start.current = event.pointerType === 'mouse' ? null : event.clientX;
    },
    onPointerUp: (event: PointerEvent): void => {
      const moved = start.current === null ? 0 : event.clientX - start.current;
      start.current = null;
      if (Math.abs(moved) > SWIPE) go(shown.now + (moved < 0 ? 1 : -1));
    },
  };
  const next = (): void => {
    go(shown.now + 1);
  };
  return { ...shown, go, next, swipe };
}

function RoundButton(props: {
  readonly label: string;
  readonly icon: SiteIconName;
  readonly onClick: () => void;
}): JSX.Element {
  return (
    <button type="button" aria-label={props.label} onClick={props.onClick} className="site-round">
      <SiteIcon name={props.icon} />
    </button>
  );
}

function Dots(props: { readonly now: number; readonly go: (index: number) => void }): JSX.Element {
  return (
    <div role="group" aria-label="Elegir afiche" className="mr-auto flex sm:gap-1.5">
      {POSTERS.map((poster, index) => (
        <button
          key={poster.title}
          type="button"
          aria-label={`Afiche ${String(index + 1)}: ${poster.title}`}
          aria-pressed={index === props.now}
          onClick={() => {
            props.go(index);
          }}
          className="site-dot"
        />
      ))}
    </div>
  );
}

function Controls(props: {
  readonly now: number;
  readonly paused: boolean;
  readonly go: (index: number) => void;
  readonly onPause: () => void;
}): JSX.Element {
  const { now, paused, go } = props;
  return (
    <div className="site-frame site-poster-controls">
      <Dots now={now} go={go} />
      <SiteTour />
      <RoundButton
        label="Afiche anterior"
        icon="left"
        onClick={() => {
          go(now - 1);
        }}
      />
      <RoundButton
        label="Afiche siguiente"
        icon="right"
        onClick={() => {
          go(now + 1);
        }}
      />
      <RoundButton
        label={paused ? 'Reanudar los afiches' : 'Pausar los afiches'}
        icon={paused ? 'play' : 'pause'}
        onClick={props.onPause}
      />
    </div>
  );
}

function Timer(props: { readonly now: number; readonly onEnd: () => void }): JSX.Element {
  return (
    <div aria-hidden="true" className="site-timer">
      <i key={props.now} data-testid="tiempo-del-afiche" onAnimationEnd={props.onEnd} />
    </div>
  );
}

export function HeroPosters(): JSX.Element {
  const section = useRef<HTMLElement>(null);
  const visible = useOnScreen(section);
  const [paused, setPaused] = useState(false);
  const { now, before, go, next, swipe } = usePosters();
  const togglePause = (): void => {
    setPaused(!paused);
  };
  return (
    <section
      ref={section}
      aria-label="Afiches de ARZA ONE"
      data-paused={paused || !visible}
      className="site-posters"
      {...swipe}
    >
      <h1 className="sr-only">ARZA ONE, la plataforma empresarial de ARZA TECH</h1>
      <div className="site-slides">
        {POSTERS.map((poster, index) => (
          <Slide
            key={poster.title}
            poster={poster}
            index={index}
            state={index === now ? 'on' : index === before ? 'was' : 'off'}
          />
        ))}
      </div>
      <Controls now={now} paused={paused} go={go} onPause={togglePause} />
      <Timer now={now} onEnd={next} />
    </section>
  );
}
