'use client';

import Link from 'next/link';
import { useRef, useState, type JSX } from 'react';

import { ABOUT_PATH } from './about-content';
import { FlapBoard } from './flap-board';
import { LOGIN_PATH } from './poster-content';
import { SITE_ENTRY_PATHS, sectionHref } from './site-content';
import { GoIcon, SiteIcon } from './site-icons';
import { useOnScreen } from './site-motion';
import { OldAnchors } from './site-sections';

// Cinta de la portada (vitrina «Retícula viva», 12/2026): arriba el tablero de anuncios y abajo los
// accesos, que corren solos. Se detiene con su botón, al señalarla, al enfocarla y fuera de la
// pantalla; con movimiento reducido queda quieta y se desliza a mano.

const SHORTCUTS: readonly { readonly href: string; readonly label: string }[] = [
  { href: sectionHref('cotizar'), label: 'Solicitar cotización' },
  { href: '/verificar', label: 'Verificar documento' },
  { href: LOGIN_PATH, label: 'Ingresar a plataforma' },
  { href: '/pqrsf', label: 'PQRSF' },
  { href: SITE_ENTRY_PATHS.news, label: 'Publicaciones' },
  { href: SITE_ENTRY_PATHS.project, label: 'Proyectos' },
  { href: ABOUT_PATH, label: 'Nosotros' },
];

function Shortcuts({ repeated }: { readonly repeated: boolean }): JSX.Element {
  return (
    <ul aria-hidden={repeated ? true : undefined}>
      {SHORTCUTS.map((item) => (
        <li key={item.href}>
          <Link href={item.href} className="site-chip" {...(repeated ? { tabIndex: -1 } : {})}>
            {item.label}
            <GoIcon />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Cada mitad repite los accesos: así la vuelta no deja huecos en pantallas anchas. */
const COPIES = [false, true, true, true] as const;

export function ShortcutBand(): JSX.Element {
  const band = useRef<HTMLElement>(null);
  const visible = useOnScreen(band);
  const [paused, setPaused] = useState(false);
  const stopped = paused || !visible;
  return (
    <section
      ref={band}
      id="cinta"
      aria-label="Anuncios y accesos rápidos"
      data-paused={stopped}
      className="site-dark site-band relative"
    >
      <OldAnchors ids={['atencion', 'pqrsf', 'datos-personales']} />
      <FlapBoard running={!stopped} />
      <div className="flex items-center">
        <nav aria-label="Atajos" className="site-marquee">
          <div className="site-marquee-track">
            {COPIES.map((repeated, index) => (
              <Shortcuts key={String(index)} repeated={repeated} />
            ))}
          </div>
        </nav>
        <button
          type="button"
          aria-label={paused ? 'Mover la cinta' : 'Detener la cinta'}
          onClick={() => {
            setPaused(!paused);
          }}
          className="site-round mr-3.5 ml-1.5"
        >
          <SiteIcon name={paused ? 'play' : 'pause'} />
        </button>
      </div>
    </section>
  );
}
