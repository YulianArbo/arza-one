import { Button } from '@arza/ui';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { ABOUT_PATH } from './about-content';
import { quoteHref } from './site-content';
import { SiteFilm } from './site-film';
import { SiteArt } from './site-art';

// Video, banner de la demostración y puerta a «Nosotros» en la portada (vitrina con material real,
// 12/2026).

export function FilmSection(): JSX.Element {
  return (
    <section
      aria-labelledby="video-titulo"
      id="video"
      className="bg-brand-panel pt-20 text-brand-panel-foreground sm:pt-28 [--ring:var(--brand-accent)]"
    >
      <h2 id="video-titulo" className="sr-only">
        Video de ARZA ONE
      </h2>
      <div className="site-frame">
        <SiteFilm />
      </div>
    </section>
  );
}

/** Banner publicitario: una sola invitación, sin precios ni vigencia. */
export function DemoBanner(): JSX.Element {
  return (
    <section aria-labelledby="demostracion-titulo" className="site-frame py-20 sm:py-28">
      <div className="site-zoom relative isolate flex min-h-120 items-end overflow-hidden rounded-2xl bg-brand-navy text-white sm:items-center [--ring:var(--brand-accent)]">
        <SiteArt
          name="demostracion"
          sizes="(min-width: 87.5rem) 87.5rem, 100vw"
          className="-z-10 object-[68%_50%]"
        />
        <span className="site-banner-shade absolute inset-0 -z-10" />
        <div className="flex max-w-xl flex-col items-start gap-5 p-6 sm:p-12 lg:p-16">
          <h2 id="demostracion-titulo" className="text-title">
            Traiga un proceso de su empresa. Véalo en{' '}
            <span className="whitespace-nowrap">ARZA ONE.</span>
          </h2>
          <p className="text-lg text-white/85">
            En la demostración partimos de una tarea real de su equipo: una compra, un contrato o
            una queja por responder.
          </p>
          <Button className="site-press rounded-full px-7" asChild size="lg">
            <Link href={quoteHref('saas')}>
              Agendar mi demostración
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export function AboutTeaser(): JSX.Element {
  return (
    <section
      aria-labelledby="nosotros-titulo"
      id="nosotros"
      className="relative isolate flex min-h-[80svh] items-end overflow-hidden bg-brand-navy text-white [--ring:var(--brand-accent)]"
    >
      <SiteArt name="ciudadDia" sizes="100vw" className="-z-10" />
      <span className="site-tile-shade absolute inset-0 -z-10" />
      <div className="site-frame flex flex-col gap-8 py-16 sm:py-20 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex max-w-3xl flex-col gap-5">
          <h2 id="nosotros-titulo" className="text-title">
            Somos ARZA TECH, una fábrica de software en Bogotá
          </h2>
          <p className="max-w-2xl text-lg text-white/85">
            Conectamos procesos, datos y personas. Trabajamos con una convicción: la buena
            tecnología se nota poco, porque todo fluye.
          </p>
        </div>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="site-press shrink-0 self-start rounded-full border-white/50 bg-brand-navy/60 px-7 text-white hover:bg-brand-navy lg:self-end"
        >
          <Link href={ABOUT_PATH}>
            Conocer nuestra historia
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
