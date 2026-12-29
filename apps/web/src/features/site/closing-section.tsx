'use client';

import { useRef, useState, type JSX } from 'react';

import { sectionHref } from './site-content';
import { useOnScreen } from './site-motion';
import { SiteAction, SiteTitle } from './site-sections';
import { PauseButton } from './word-band';

// Cierre de la portada (vitrina «Retícula viva», 12/2026): una sola invitación y el nombre en
// contorno, que corre en bucle mientras se ve.

const NAMES = Array.from({ length: 8 }, (_, index) => index);

export function ClosingSection(): JSX.Element {
  const loop = useRef<HTMLDivElement>(null);
  const visible = useOnScreen(loop);
  const [paused, setPaused] = useState(false);
  return (
    <section
      aria-labelledby="cierre-titulo"
      id="cierre"
      className="site-dark relative overflow-x-clip border-t border-(--site-line-dark) pt-16 pb-6 sm:pt-24"
    >
      <div className="site-frame">
        <SiteTitle id="cierre-titulo" className="max-w-[16em]">
          Ordene su empresa en un solo sistema, a su ritmo.
        </SiteTitle>
        <p data-enter="text" className="mt-5 mb-8 max-w-[34em] text-lg text-(--site-on-dark-soft)">
          Empiece por un módulo, agregue el resto cuando lo necesite. Le mostramos ARZA ONE con sus
          propios procesos.
        </p>
        <SiteAction href={sectionHref('cotizar')} kind="white">
          Solicitar cotización
        </SiteAction>
      </div>
      <div ref={loop} aria-hidden="true" data-paused={paused || !visible} className="site-loop">
        <div>
          {NAMES.map((name) => (
            <span key={name} />
          ))}
        </div>
      </div>
      <PauseButton
        paused={paused}
        what="el nombre ARZA ONE"
        onToggle={() => {
          setPaused(!paused);
        }}
      />
    </section>
  );
}
