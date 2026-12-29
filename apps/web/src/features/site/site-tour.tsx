'use client';

import { useEffect, useEffectEvent, useRef, useState, type JSX } from 'react';

import { SiteIcon } from './site-icons';
import { reducedMotion } from './site-motion';

// «Ver recorrido de 1 minuto» (vitrina «Retícula viva», 12/2026): baja solo por las secciones de la
// portada y dice qué se ve en cada una. Se detiene con su botón, con Escape o apenas la persona
// se desplaza.

const STOPS = [
  {
    section: 'cinta',
    title: 'Anuncios y accesos',
    text: 'Los comunicados vigentes y cada trámite, a un clic.',
  },
  {
    section: 'plataforma',
    title: 'La plataforma',
    text: 'Comercial, contratos, talento humano, portal y PQRSF.',
  },
  {
    section: 'paises',
    title: 'Las reglas de cada país',
    text: 'Festivos, datos personales y plazos legales.',
  },
  { section: 'servicios', title: 'Servicios', text: 'Lo que ARZA TECH diseña, construye y opera.' },
  { section: 'cotizar', title: 'Cotizar', text: 'Tres pasos, sin crear cuenta.' },
  { section: 'publicaciones', title: 'Publicaciones', text: 'Noticias y proyectos de ARZA TECH.' },
  {
    section: 'ingresar',
    title: 'Ingresar',
    text: 'Un solo acceso para clientes y para su equipo.',
  },
  {
    section: 'verificar',
    title: 'Verificar un documento',
    text: 'Con el código o con el archivo PDF.',
  },
] as const;

const STOP_MS = 60_000 / STOPS.length;
const STOPPERS = ['wheel', 'touchmove'] as const;

/** Lleva la página a cada parada; al terminar o al desplazarse la persona, avisa. */
function useTourSteps(onEnd: () => void): number {
  const [step, setStep] = useState(0);
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (step === STOPS.length - 1) end();
      else setStep(step + 1);
    }, STOP_MS);
    document
      .getElementById(STOPS[step]?.section ?? '')
      ?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
    return () => {
      clearTimeout(timer);
    };
  }, [step]);
  useEffect(() => {
    const stop = (): void => {
      end();
    };
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') end();
    };
    for (const name of STOPPERS) window.addEventListener(name, stop, { passive: true });
    window.addEventListener('keydown', escape);
    return () => {
      for (const name of STOPPERS) window.removeEventListener(name, stop);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  return step;
}

function TourBar({ onStop }: { readonly onStop: () => void }): JSX.Element {
  const step = useTourSteps(onStop);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
  }, []);
  const stop = STOPS[step];
  return (
    <div className="site-dark site-tour">
      <div aria-hidden="true" className="site-timer">
        <i />
      </div>
      <p role="status" className="min-w-0 flex-1 text-sm">
        <strong className="font-semibold text-white">{stop?.title}</strong>
        <span className="block">{stop?.text}</span>
      </p>
      <button ref={button} type="button" onClick={onStop} className="site-btn site-btn-line">
        Detener
      </button>
    </div>
  );
}

export function SiteTour(): JSX.Element {
  const [running, setRunning] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRunning(true);
        }}
        className="hidden min-h-11 items-center gap-2 px-3 text-sm font-medium text-white underline decoration-white/50 hover:decoration-white sm:inline-flex"
      >
        <SiteIcon name="play" />
        Ver recorrido de 1 minuto
      </button>
      {running ? (
        <TourBar
          onStop={() => {
            setRunning(false);
          }}
        />
      ) : null}
    </>
  );
}
