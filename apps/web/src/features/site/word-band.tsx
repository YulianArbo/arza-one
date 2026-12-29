'use client';

import { useRef, useState, type JSX } from 'react';

import { SiteIcon } from './site-icons';
import { useOnScreen, useWordBand } from './site-motion';

// Banda de palabras (vitrina «Retícula viva», 12/2026): dos filas que corren en sentidos opuestos y
// siguen la velocidad del desplazamiento. Quieta fuera de la pantalla, con su botón y con
// movimiento reducido.

const ROWS = [
  ['Cotice', 'Contrate', 'Firme', 'Verifique'],
  ['Radique', 'Atienda', 'Archive', 'Apruebe'],
] as const;
/** Copias para que la vuelta no deje huecos en pantallas anchas. */
const COPIES = [0, 1, 2] as const;

/** Botón de pausa de lo que se mueve solo; en la esquina de su banda. */
export function PauseButton(props: {
  readonly paused: boolean;
  readonly what: string;
  readonly onToggle: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-label={`${props.paused ? 'Mover' : 'Detener'} ${props.what}`}
      onClick={props.onToggle}
      className="site-round absolute right-3.5 bottom-2 z-2 motion-reduce:hidden"
    >
      <SiteIcon name={props.paused ? 'play' : 'pause'} />
    </button>
  );
}

export function WordBand(): JSX.Element {
  const band = useRef<HTMLDivElement>(null);
  const visible = useOnScreen(band);
  const [paused, setPaused] = useState(false);
  useWordBand(band, visible && !paused);
  return (
    <section aria-label="Lo que se hace en ARZA ONE" className="relative">
      <p className="sr-only">
        Cotice, contrate, firme, verifique, radique, atienda, archive y apruebe en ARZA ONE.
      </p>
      <div ref={band} aria-hidden="true" className="site-words">
        {ROWS.map((words) => (
          <div key={words[0]} className="site-words-row">
            {COPIES.map((copy) => (
              <div key={copy}>
                {words.map((word) => (
                  <span key={word}>
                    {word}
                    <svg viewBox="0 0 12 18">
                      <path d="M8 0h4L4 18H0z" fill="currentColor" />
                    </svg>
                  </span>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <PauseButton
        paused={paused}
        what="la banda de palabras"
        onToggle={() => {
          setPaused(!paused);
        }}
      />
    </section>
  );
}
