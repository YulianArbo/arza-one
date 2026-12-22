import { SITE_SERVICES, type SiteService } from '@arza/contracts';
import { Button } from '@arza/ui';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { SERVICES, quoteHref, sectionHref } from './site-content';
import { SiteArt, type SiteArtName } from './site-art';
import { SectionHeading } from './site-sections';

// Servicios de ARZA TECH (vitrina con material real, 12/2026): en escritorio la foto de la izquierda
// cambia con el servicio que se señala o se enfoca (globals.css, site-services); en celular cada
// servicio trae su foto.

const SERVICE_PHOTOS: Readonly<Record<SiteService, SiteArtName>> = {
  custom_software: 'software',
  digital_consulting: 'consultoria',
  cloud: 'nube',
  saas: 'saas',
  support: 'soporte',
};

type Service = (typeof SERVICES)[number];

function ServicePhotos(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="site-services-photos site-tilt sticky top-[calc(var(--site-header-height,4.5rem)+2rem)] hidden aspect-4/5 max-h-[38rem] w-full overflow-hidden rounded-2xl bg-muted lg:block"
    >
      {SERVICES.map((service) => (
        <div key={service.key} data-photo={service.key} className="absolute inset-0">
          <SiteArt name={SERVICE_PHOTOS[service.key]} sizes="(min-width: 64rem) 40vw, 1px" />
        </div>
      ))}
    </div>
  );
}

function ServiceRow({ service }: { readonly service: Service }): JSX.Element {
  const title = SITE_SERVICES[service.key];
  return (
    <li
      data-service={service.key}
      className="site-row group relative flex flex-col gap-4 py-7 lg:py-8"
    >
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-muted lg:hidden">
        <SiteArt name={SERVICE_PHOTOS[service.key]} sizes="(min-width: 64rem) 1px, 100vw" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="flex flex-col gap-2">
          <h3 className="text-section">{title}</h3>
          <p className="text-lg text-muted-foreground">{service.text}</p>
        </div>
        <Link
          href={quoteHref(service.key)}
          className="site-link inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start font-medium text-primary after:absolute after:inset-0 sm:self-end"
        >
          Cotizar<span className="sr-only"> {title}</span>
          <ArrowRight aria-hidden="true" className="site-arrow size-4" />
        </Link>
      </div>
    </li>
  );
}

export function ServicesSection(): JSX.Element {
  return (
    <section aria-labelledby="servicios-titulo" id="servicios" className="py-20 sm:py-28">
      <div className="site-frame flex flex-col gap-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading id="servicios-titulo" title="Servicios de ARZA TECH para su empresa">
            <p className="max-w-2xl text-lg text-muted-foreground">
              Entendemos el problema, diseñamos la solución, la construimos, la ponemos en marcha y
              la acompañamos.
            </p>
          </SectionHeading>
          <Button asChild variant="outline" className="site-press shrink-0 self-start rounded-full">
            <Link href={sectionHref('contacto')}>Cuéntenos sobre su proyecto</Link>
          </Button>
        </div>
        <div className="site-services grid items-start gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <ServicePhotos />
          <ul className="divide-y border-y">
            {SERVICES.map((service) => (
              <ServiceRow key={service.key} service={service} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
