import { SITE_SERVICES } from '@arza/contracts';
import { Button } from '@arza/ui';
import {
  ArrowDown,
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
  readonly eyebrow: string;
  readonly title: string;
  /** Sobre el panel de marca (siempre oscuro), el antetítulo va en el azul claro de la marca. */
  readonly onPanel?: boolean;
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <span
        className={`text-xs font-medium tracking-[0.12em] uppercase ${props.onPanel === true ? 'text-brand-accent' : 'text-primary'}`}
      >
        {props.eyebrow}
      </span>
      <h2 id={props.id} className="text-title">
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
              className="flex min-h-14 items-center justify-between gap-2 px-1 py-3 text-sm font-medium transition-colors duration-200 hover:text-primary lg:px-3"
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
    <section aria-labelledby="portada" className="border-b">
      <div className="site-frame grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col gap-6">
          <span className="text-xs font-medium tracking-[0.12em] text-primary uppercase">
            ARZA ONE · Plataforma empresarial
          </span>
          <h1 id="portada" className="text-display">
            Gestione su operación en un solo lugar.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Conecte proyectos, documentos, clientes y aprobaciones. Si necesita una solución a la
            medida, el equipo de ARZA TECH puede acompañarle.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={sectionHref('plataforma')}>
                Explorar la plataforma
                <ArrowDown aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={sectionHref('cotizar')}>Solicitar cotización</Link>
            </Button>
          </div>
        </div>
        <HeroPreview />
      </div>
      <HomeShortcuts />
    </section>
  );
}

const SERVICE_ICONS: readonly LucideIcon[] = [Code2, Lightbulb, Cloud, Database, Wrench];

function ServiceCard(props: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
  readonly href: string;
}): JSX.Element {
  const Icon = props.icon;
  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-5 transition-colors duration-200 focus-within:border-primary hover:border-primary">
      <Icon aria-hidden="true" className="size-5 text-primary" />
      <h3 className="font-medium">{props.title}</h3>
      <p className="flex-1 text-sm text-muted-foreground">{props.text}</p>
      <Link
        href={props.href}
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-primary hover:underline"
      >
        Cotizar<span className="sr-only"> {props.title}</span>
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </li>
  );
}

export function ServicesSection(): JSX.Element {
  return (
    <section
      aria-labelledby="servicios-titulo"
      id="servicios"
      className="site-frame flex flex-col gap-8 py-16 sm:py-20"
    >
      <SectionHeading
        id="servicios-titulo"
        eyebrow="Servicios de ARZA TECH"
        title="Soluciones para su empresa"
      >
        <p className="max-w-2xl text-muted-foreground">
          Ingeniería documentada y acompañamiento de principio a fin para empresas colombianas.
        </p>
      </SectionHeading>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {SERVICES.map((service, index) => (
          <ServiceCard
            key={service.key}
            icon={SERVICE_ICONS[index] ?? Code2}
            title={SITE_SERVICES[service.key]}
            text={service.text}
            href={quoteHref(service.key)}
          />
        ))}
      </ul>
      <Button asChild variant="outline" className="self-start">
        <Link href={sectionHref('contacto')}>Cuéntenos sobre su proyecto</Link>
      </Button>
    </section>
  );
}
