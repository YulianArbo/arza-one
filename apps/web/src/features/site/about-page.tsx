import type { JSX } from 'react';

import { MISSION, QUALITY_POLICY, STEPS, STORY, VALUES, VISION } from './about-content';
import { SiteBlocks } from './site-blocks';
import { CONTACT_PATH, quoteHref } from './site-content';
import { SiteIcon } from './site-icons';
import { SitePhoto, SiteStripe } from './site-photo';
import { SiteAction, SiteTitle } from './site-sections';

// Página «Nosotros» (12/2026; «Retícula viva»): la historia, el nombre, la misión, la visión, los
// valores y la forma de trabajar de ARZA TECH.

function AboutHero(): JSX.Element {
  return (
    <section
      aria-labelledby="nosotros-portada"
      className="site-dark relative overflow-hidden [--poster:var(--site-navy)]"
    >
      <SiteStripe colors={['var(--site-support)', 'var(--site-blue)']} />
      <div className="site-frame relative grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <h1 id="nosotros-portada" className="text-balance text-white">
            Conectamos lo que su empresa tiene separado.
          </h1>
          <p className="mt-6 max-w-xl text-lg">
            Somos ARZA TECH S.A.S., una fábrica de software y consultora de transformación digital
            en Bogotá.
          </p>
        </div>
        <div className="aspect-4/3 overflow-hidden rounded-md border-8 border-white">
          <SitePhoto name="equipo" sizes="(min-width: 64rem) 45vw, 100vw" first />
        </div>
      </div>
    </section>
  );
}

const LINES = [
  { label: 'Procesos', path: 'M0 40 C 220 40 250 150 420 150', y: 28 },
  { label: 'Datos', path: 'M0 150 L 420 150', y: 138 },
  { label: 'Personas', path: 'M0 260 C 220 260 250 150 420 150', y: 248 },
] as const;

/** Tres líneas que se vuelven una: la idea de la Y del logotipo. */
function ConvergingLines(): JSX.Element {
  return (
    <svg
      viewBox="0 0 640 300"
      role="img"
      aria-label="Procesos, datos y personas se unen en una sola línea"
      className="w-full text-(--site-accent)"
    >
      <g fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round">
        {LINES.map((line) => (
          <path key={line.label} d={line.path} />
        ))}
        <path d="M420 150 L 630 150" strokeWidth="18" />
      </g>
      {LINES.map((line) => (
        <text
          key={line.label}
          x="2"
          y={line.y - 6}
          className="fill-foreground text-xl font-semibold"
        >
          {line.label}
        </text>
      ))}
    </svg>
  );
}

function Story({ body }: { readonly body: string }): JSX.Element {
  return (
    <section
      aria-labelledby="historia-titulo"
      className="site-frame site-section grid gap-10 lg:grid-cols-2 lg:gap-16"
    >
      <div className="flex flex-col gap-10 lg:sticky lg:top-28 lg:self-start">
        <SiteTitle id="historia-titulo">Nuestra historia empieza en las islas</SiteTitle>
        <ConvergingLines />
      </div>
      <div className="max-w-[65ch] text-lg">
        <SiteBlocks body={body} />
      </div>
    </section>
  );
}

function Name(): JSX.Element {
  return (
    <section aria-labelledby="nombre-titulo" className="site-dark overflow-hidden">
      <div className="site-frame site-section flex flex-col gap-8">
        <h2 id="nombre-titulo" className="site-wordmark">
          <span className="text-(--site-blue-soft)">AR</span>boleda
          <br />
          <span className="text-(--site-blue-soft)">ZA</span>mbrano
        </h2>
        <p className="max-w-[60ch] text-lg">
          ARZA une los dos apellidos de nuestro fundador. También resume cómo trabajamos: de la A a
          la Z, desde entender el problema hasta sostener la solución en el tiempo.
        </p>
      </div>
    </section>
  );
}

function Purpose(props: {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}): JSX.Element {
  return (
    <section
      aria-labelledby={props.id}
      className="grid gap-4 border-t py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16"
    >
      <SiteTitle id={props.id}>{props.title}</SiteTitle>
      <p data-enter="text" className="max-w-[70ch] text-lg text-pretty">
        {props.text}
      </p>
    </section>
  );
}

function MissionAndVision(): JSX.Element {
  return (
    <div className="site-frame site-section flex flex-col gap-12 overflow-x-clip">
      <div data-enter="photo" className="aspect-4/3 rounded-md sm:aspect-21/9">
        <SitePhoto name="talento" sizes="(min-width: 77.5rem) 77.5rem, 100vw" />
      </div>
      <div>
        <Purpose id="mision-titulo" title="Misión" text={MISSION} />
        <Purpose id="vision-titulo" title="Visión" text={VISION} />
      </div>
    </div>
  );
}

function Values(): JSX.Element {
  return (
    <section aria-labelledby="valores-titulo" className="overflow-x-clip border-y bg-card">
      <div className="site-frame site-section grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SiteTitle id="valores-titulo" className="lg:sticky lg:top-28 lg:self-start">
          Los valores que nos exigimos
        </SiteTitle>
        <div>
          <ul data-enter="rows">
            {VALUES.map((value) => (
              <li key={value.name} className="flex flex-col gap-2 border-t py-7">
                <h3 className="text-2xl leading-tight">{value.name}</h3>
                <p className="max-w-[65ch] text-muted-foreground">{value.text}</p>
              </li>
            ))}
          </ul>
          <details className="border-y">
            <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 text-lg font-semibold text-foreground">
              Leer nuestra política de calidad
              <SiteIcon name="down" className="site-chevron" />
            </summary>
            <p className="max-w-[65ch] pb-8 text-muted-foreground">{QUALITY_POLICY}</p>
          </details>
        </div>
      </div>
    </section>
  );
}

function Steps(): JSX.Element {
  return (
    <section aria-labelledby="pasos-titulo" className="site-section overflow-x-clip">
      <div className="site-frame flex flex-col gap-10">
        <SiteTitle id="pasos-titulo">Así trabajamos, de la A a la Z</SiteTitle>
        <ol data-enter="rows" className="border-t">
          {STEPS.map((step) => (
            <li
              key={step.name}
              className="grid gap-x-16 gap-y-1 border-b py-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            >
              <h3 className="text-2xl leading-tight">{step.name}</h3>
              <p className="text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Closing(): JSX.Element {
  return (
    <section aria-labelledby="hablemos-titulo" className="site-dark overflow-x-clip">
      <div className="site-frame site-section flex flex-col items-start gap-8">
        <SiteTitle id="hablemos-titulo" className="max-w-[18ch]">
          Cuéntenos qué tiene separado su empresa.
        </SiteTitle>
        <div className="flex flex-wrap gap-3">
          <SiteAction href={CONTACT_PATH} kind="white">
            Escribir a ARZA TECH
          </SiteAction>
          <SiteAction href={quoteHref('saas')} kind="line">
            Solicitar demostración
          </SiteAction>
        </div>
      </div>
    </section>
  );
}

/** `story`: el texto publicado en «Sitio web › Páginas» con la dirección «nosotros», si lo hay. */
export function AboutPage({ story }: { readonly story: string | null }): JSX.Element {
  return (
    <>
      <AboutHero />
      <Story body={story ?? STORY} />
      <Name />
      <MissionAndVision />
      <Values />
      <Steps />
      <Closing />
    </>
  );
}
