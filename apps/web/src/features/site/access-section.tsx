'use client';

import { useState, type JSX } from 'react';

import { LOGIN_PATH } from './poster-content';
import { SitePhoto } from './site-photo';
import { OldAnchors, SiteAction, SiteTitle } from './site-sections';

// «Ingresar a la plataforma» (vitrina «Retícula viva», 12/2026): un solo ingreso para los clientes y
// para el equipo; la dirección que se muestra cambia con el selector.

const SPACES = [
  {
    label: 'Portal de clientes',
    address: 'clientes.arzatech.co',
    who: 'Clientes',
    text: 'Documentos, avance del proyecto y solicitudes.',
  },
  {
    label: 'Portal empresarial',
    address: 'app.arzatech.co',
    who: 'Empresa',
    text: 'Comercial, contratos, talento humano y PQRSF.',
  },
] as const;

function AccessStage(): JSX.Element {
  const [chosen, setChosen] = useState<(typeof SPACES)[number]>(SPACES[0]);
  return (
    <div className="site-access-stage">
      <div data-enter="photo" className="site-access-photo">
        <SitePhoto name="portal" sizes="(min-width: 64rem) 45vw, 100vw" />
        <p
          aria-live="polite"
          className="site-pill site-num absolute top-4 left-4 z-2 bg-white font-medium text-(--site-navy)"
        >
          {chosen.address}
        </p>
      </div>
      <div className="site-access-card">
        <h3 className="mb-3.5 text-lg">Ingresar</h3>
        <div role="group" aria-label="Tipo de acceso" className="site-segment mb-3.5">
          {SPACES.map((space) => (
            <button
              key={space.address}
              type="button"
              aria-pressed={space.address === chosen.address}
              onClick={() => {
                setChosen(space);
              }}
            >
              {space.label}
            </button>
          ))}
        </div>
        <p className="mb-4 text-sm text-muted-foreground">{chosen.text}</p>
        <SiteAction href={LOGIN_PATH} kind="main" className="w-full">
          Ingresar a plataforma
        </SiteAction>
      </div>
    </div>
  );
}

export function AccessSection(): JSX.Element {
  return (
    <section
      aria-labelledby="ingresar-titulo"
      id="ingresar"
      className="site-section relative overflow-x-clip border-t"
    >
      <OldAnchors ids={['acceso']} />
      <div className="site-frame grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <SiteTitle id="ingresar-titulo">Ingresar a la plataforma</SiteTitle>
          <p data-enter="text" className="site-lead mt-4">
            Un solo acceso para sus clientes y para su equipo. Cada quien ve lo que le corresponde
            según su usuario.
          </p>
          <dl className="mt-8 grid gap-6 sm:grid-cols-2">
            {SPACES.map((space) => (
              <div key={space.who} className="border-t pt-4">
                <dt className="font-semibold text-foreground">{space.who}</dt>
                <dd className="mt-1 text-muted-foreground">{space.text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <AccessStage />
      </div>
    </section>
  );
}
