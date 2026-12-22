import { Button } from '@arza/ui';
import { ArrowRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { MISSION, QUALITY_POLICY, STEPS, STORY, VALUES, VISION } from './about-content';
import { SiteBlocks } from './site-blocks';
import { quoteHref, sectionHref } from './site-content';
import { SiteArt, type SiteArtName } from './site-art';

// Página «Nosotros» (vitrina con material real, 12/2026): la historia, el nombre, la misión, la
// visión, los valores y la forma de trabajar de ARZA TECH.

function AboutHero(): JSX.Element {
  return (
    <section
      aria-labelledby="nosotros-portada"
      data-site-hero=""
      className="relative isolate flex min-h-[86svh] items-end overflow-hidden bg-brand-navy text-white"
    >
      <div className="site-hero-photo absolute inset-0 -z-10">
        <SiteArt name="ciudadDia" sizes="100vw" first />
      </div>
      <span className="site-about-shade absolute inset-0 -z-10" />
      <div className="site-frame pt-32 pb-16 sm:pb-20">
        <h1 id="nosotros-portada" className="site-enter site-display max-w-[17ch]">
          Conectamos lo que su empresa tiene separado.
        </h1>
        <p className="site-enter mt-6 max-w-2xl text-lg text-white/90 [--enter-delay:90ms] sm:text-xl">
          Somos ARZA TECH S.A.S., una fábrica de software y consultora de transformación digital en
          Bogotá.
        </p>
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
      className="site-converge w-full text-primary"
    >
      <g fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round">
        {LINES.map((line) => (
          <path key={line.label} d={line.path} pathLength="1" />
        ))}
        <path
          d="M420 150 L 634 150"
          pathLength="1"
          className="site-converge-out"
          strokeWidth="18"
        />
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
    <section aria-labelledby="historia-titulo" className="site-frame py-20 sm:py-28">
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="flex flex-col gap-10 lg:sticky lg:top-[calc(var(--site-header-height,4.5rem)+3rem)] lg:self-start">
          <h2 id="historia-titulo" className="text-title">
            Nuestra historia empieza en las islas
          </h2>
          <ConvergingLines />
        </div>
        <div className="site-story text-lg sm:text-xl">
          <SiteBlocks body={body} />
        </div>
      </div>
    </section>
  );
}

function Name(): JSX.Element {
  return (
    <section
      aria-labelledby="nombre-titulo"
      className="overflow-hidden bg-brand-panel text-brand-panel-foreground"
    >
      <div className="site-frame flex flex-col gap-10 py-20 sm:py-28">
        <h2 id="nombre-titulo" className="site-wordmark">
          <span className="text-brand-accent">AR</span>boleda
          <br />
          <span className="text-brand-accent">ZA</span>mbrano
        </h2>
        <p className="max-w-3xl text-section text-balance text-brand-panel-muted">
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
      className="grid gap-4 border-t py-10 lg:grid-cols-[14rem_1fr]"
    >
      <h2 id={props.id} className="text-title">
        {props.title}
      </h2>
      <p className="text-lg leading-relaxed text-pretty sm:text-xl">{props.text}</p>
    </section>
  );
}

function MissionAndVision(): JSX.Element {
  return (
    <div className="site-frame flex flex-col gap-14 py-20 sm:py-28">
      <div className="site-reveal relative aspect-4/3 overflow-hidden rounded-2xl bg-muted sm:aspect-21/9">
        <SiteArt name="puente" sizes="(min-width: 87.5rem) 87.5rem, 100vw" />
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
    <section aria-labelledby="valores-titulo" className="border-y bg-card">
      <div className="site-frame grid gap-12 py-20 sm:py-28 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20">
        <h2 id="valores-titulo" className="text-title lg:sticky lg:top-28 lg:self-start">
          Los valores que nos exigimos
        </h2>
        <div className="flex flex-col">
          <ul>
            {VALUES.map((value) => (
              <li key={value.name} className="flex flex-col gap-3 border-t py-8">
                <h3 className="text-section">{value.name}</h3>
                <p className="max-w-2xl text-lg text-muted-foreground">{value.text}</p>
              </li>
            ))}
          </ul>
          <details className="site-details group border-y">
            <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 text-lg font-semibold">
              Leer nuestra política de calidad
              <ChevronDown
                aria-hidden="true"
                className="site-chevron size-5 shrink-0 text-primary"
              />
            </summary>
            <p className="max-w-2xl pb-8 text-lg text-muted-foreground">{QUALITY_POLICY}</p>
          </details>
        </div>
      </div>
    </section>
  );
}

const STEP_ART = {
  Entender: 'consultoria',
  Diseñar: 'firma',
  Construir: 'software',
  'Poner en marcha': 'lanzamiento',
  Acompañar: 'soporte',
} as const satisfies Record<(typeof STEPS)[number]['name'], SiteArtName>;

function Steps(): JSX.Element {
  return (
    <section
      aria-labelledby="pasos-titulo"
      className="site-frame flex flex-col gap-12 py-20 sm:py-28"
    >
      <h2 id="pasos-titulo" className="text-title">
        Así trabajamos, de la A a la Z
      </h2>
      <ol className="site-steps grid gap-8 lg:grid-cols-5 lg:gap-6">
        {STEPS.map((step) => (
          <li key={step.name} className="site-tilt site-zoom site-reveal flex flex-col gap-2">
            <div className="relative mb-3 aspect-4/3 overflow-hidden rounded-xl bg-muted">
              <SiteArt name={STEP_ART[step.name]} sizes="(min-width: 64rem) 20vw, 100vw" />
            </div>
            <h3 className="text-card-title font-semibold">{step.name}</h3>
            <p className="text-muted-foreground">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Closing(): JSX.Element {
  return (
    <section
      aria-labelledby="hablemos-titulo"
      className="site-close relative overflow-hidden bg-brand-panel text-brand-panel-foreground [--ring:var(--brand-accent)]"
    >
      <div className="site-frame flex flex-col items-start gap-8 py-24 sm:py-32">
        <h2 id="hablemos-titulo" className="site-display max-w-[18ch]">
          Cuéntenos qué tiene separado su empresa.
        </h2>
        <div className="flex w-full flex-col gap-3 min-[30rem]:w-auto min-[30rem]:flex-row">
          <Button className="site-press rounded-full px-7" asChild size="lg">
            <Link href={sectionHref('contacto')}>
              Escribir a ARZA TECH
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button
            className="site-press rounded-full border-brand-panel-muted/50 bg-transparent px-7 text-brand-panel-foreground hover:bg-white/10"
            asChild
            size="lg"
            variant="outline"
          >
            <Link href={quoteHref('saas')}>Solicitar demostración</Link>
          </Button>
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
