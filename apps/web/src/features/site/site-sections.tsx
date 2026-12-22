import { Button } from '@arza/ui';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { HeroPreview } from './hero-preview';
import { ShortcutBand } from './shortcut-band';
import { quoteHref, sectionHref } from './site-content';
import { SiteArt } from './site-art';
import { Yu } from './yu';

// Portada de la vitrina (B22A; vitrina con material real, 12/2026): qué es ARZA ONE y
// atajos a los trámites públicos desde la primera pantalla.

export function SectionHeading(props: {
  readonly id: string;
  readonly title: string;
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <div className="site-reveal flex flex-col gap-4">
      <h2 id={props.id} className="text-title text-balance">
        {props.title}
      </h2>
      {props.children}
    </div>
  );
}

function HeroActions(): JSX.Element {
  return (
    <div className="site-enter mt-9 flex flex-col gap-3 [--enter-delay:170ms] min-[30rem]:flex-row">
      <Button className="site-press rounded-full px-7" asChild size="lg">
        <Link href={quoteHref('saas')}>
          Solicitar demostración
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
      <Button
        className="site-press rounded-full border-white/40 bg-transparent px-7 text-white hover:bg-white/10"
        asChild
        size="lg"
        variant="outline"
      >
        <Link href={sectionHref('cotizar')}>Cotizar un proyecto</Link>
      </Button>
    </div>
  );
}

/** Portada: la ciudad de noche a pantalla completa, la promesa, la plataforma y YU delante. */
export function Hero(): JSX.Element {
  return (
    <section
      aria-labelledby="portada"
      data-site-hero=""
      className="relative isolate flex min-h-svh flex-col overflow-hidden bg-brand-navy text-white [--ring:var(--brand-accent)]"
    >
      <div className="site-hero-photo absolute inset-0 -z-10">
        <SiteArt name="ciudadNoche" sizes="100vw" first />
      </div>
      <div className="site-hero-shade absolute inset-0 -z-10" />
      <div className="site-frame grid flex-1 items-center gap-12 pt-32 pb-14 lg:grid-cols-[1fr_1.16fr] lg:gap-12 lg:pt-28">
        <div className="min-w-0">
          <h1 id="portada" className="site-enter site-display">
            Su empresa, conectada de la A a la Z.
          </h1>
          <p className="site-enter mt-6 max-w-xl text-lg text-pretty text-white/85 [--enter-delay:90ms] sm:text-xl">
            Documentos, proyectos, clientes, contratos y talento humano en ARZA ONE, la plataforma
            hecha para la empresa colombiana.
          </p>
          <HeroActions />
        </div>
        <div className="site-hero-product site-enter relative min-w-0 [--enter-delay:260ms]">
          <div className="site-tilt">
            <HeroPreview />
          </div>
          <Yu view="body" className="site-hero-yu" />
        </div>
      </div>
      <ShortcutBand />
    </section>
  );
}
