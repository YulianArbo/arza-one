import { SITE_SERVICES } from '@arza/contracts';
import { Button } from '@arza/ui';
import {
  ArrowRight,
  ArrowUpRight,
  Cloud,
  Code2,
  Database,
  Lightbulb,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { HeroPreview } from './hero-preview';
import { SERVICES, quoteHref, sectionHref } from './site-content';

// Portada y servicios de la vitrina (B22A; ajuste de la vitrina, 12/2026): qué es ARZA ONE, qué
// hace ARZA TECH y atajos a los trámites públicos desde la primera pantalla.

export function SectionHeading(props: {
  readonly id: string;
  readonly title: string;
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <h2 id={props.id} className="text-title text-balance">
        {props.title}
      </h2>
      {props.children}
    </div>
  );
}

const SHORTCUTS: readonly { readonly href: string; readonly label: string }[] = [
  { href: sectionHref('cotizar'), label: 'Solicitar cotización' },
  { href: '/verificar', label: 'Verificar documento' },
  { href: '/pqrsf', label: 'Radicar o consultar PQRSF' },
  { href: '/iniciar-sesion', label: 'Portal de clientes' },
];

function HomeShortcuts(): JSX.Element {
  return (
    <nav aria-label="Atajos" className="border-t bg-card">
      <ul className="site-frame grid grid-cols-1 min-[22.5rem]:grid-cols-2 lg:grid-cols-4">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.label}>
            <Link
              href={shortcut.href}
              className="site-press flex min-h-14 items-center justify-between gap-2 px-1 py-3 text-sm font-medium hover:text-primary lg:px-3"
            >
              {shortcut.label}
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Hero(): JSX.Element {
  return (
    <section aria-labelledby="portada" className="site-aurora relative overflow-hidden border-b">
      <div className="site-frame flex flex-col items-center pt-12 text-center sm:pt-20">
        <h1 id="portada" className="site-enter site-display max-w-[21ch]">
          Gestione su operación en un solo lugar.
        </h1>
        <p className="site-enter mt-6 max-w-2xl text-lg text-pretty text-muted-foreground [--enter-delay:90ms] sm:text-xl">
          Documentos, proyectos, clientes, contratos, talento humano y SST en una plataforma hecha
          para Colombia: permisos por cargo, trazabilidad y plazos en días hábiles.
        </p>
        <div className="site-enter mt-9 flex w-full flex-col justify-center gap-3 [--enter-delay:170ms] min-[30rem]:w-auto min-[30rem]:flex-row">
          <Button className="site-press rounded-full px-7" asChild size="lg">
            <Link href={quoteHref('saas')}>
              Solicitar demostración
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button className="site-press rounded-full px-7" asChild size="lg" variant="outline">
            <Link href={sectionHref('cotizar')}>Cotizar un proyecto</Link>
          </Button>
        </div>
        <div className="site-enter site-stage site-stage-cut relative mt-12 w-full max-w-6xl [--enter-delay:260ms] sm:mt-16">
          <HeroPreview />
        </div>
      </div>
      <HomeShortcuts />
    </section>
  );
}

const SERVICE_ICONS: readonly LucideIcon[] = [Code2, Lightbulb, Cloud, Database, Wrench];

function ServiceRow(props: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
  readonly href: string;
}): JSX.Element {
  const Icon = props.icon;
  return (
    <li className="site-row group relative grid grid-cols-[auto_1fr] items-start gap-x-5 gap-y-1 py-6 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <span className="row-span-2 grid size-11 place-items-center rounded-xl border bg-card text-primary sm:row-span-1">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-card-title">{props.title}</h3>
        <p className="text-muted-foreground">{props.text}</p>
      </div>
      <Link
        href={props.href}
        className="site-link inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-primary after:absolute after:inset-0 sm:self-center"
      >
        Cotizar<span className="sr-only"> {props.title}</span>
        <ArrowRight aria-hidden="true" className="site-arrow size-4" />
      </Link>
    </li>
  );
}

export function ServicesSection(): JSX.Element {
  return (
    <section aria-labelledby="servicios-titulo" id="servicios" className="py-20 sm:py-28">
      <div className="site-frame grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="flex flex-col gap-6 lg:sticky lg:top-[calc(var(--site-header-height,4.5rem)+3rem)] lg:self-start">
          <SectionHeading id="servicios-titulo" title="Servicios de ARZA TECH para su empresa">
            <p className="max-w-md text-lg text-muted-foreground">
              Ingeniería documentada y acompañamiento de principio a fin para empresas colombianas.
            </p>
          </SectionHeading>
          <Button asChild variant="outline" className="site-press self-start rounded-full">
            <Link href={sectionHref('contacto')}>Cuéntenos sobre su proyecto</Link>
          </Button>
        </div>
        <ul className="divide-y border-y">
          {SERVICES.map((service, index) => (
            <ServiceRow
              key={service.key}
              icon={SERVICE_ICONS[index] ?? Code2}
              title={SITE_SERVICES[service.key]}
              text={service.text}
              href={quoteHref(service.key)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
