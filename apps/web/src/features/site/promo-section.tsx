'use client';

import { Button } from '@arza/ui';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRef, type JSX } from 'react';

import { SiteArt, type SiteArtName } from './site-art';
import { SITE_ENTRY_PATHS, quoteHref, sectionHref } from './site-content';
import { SectionHeading } from './site-sections';

// Piezas de la marca (12/2026): los flyers aprobados, como tarjetas que se deslizan. El texto es
// texto, no parte de la imagen: se lee, se amplía y se busca.

interface Promo {
  readonly art: SiteArtName;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly action: string;
}

const PROMOS: readonly Promo[] = [
  {
    art: 'lanzamiento',
    title: 'Despegue sin hojas de cálculo sueltas',
    text: 'Empiece con un proceso y sume los demás a su ritmo.',
    href: quoteHref('saas'),
    action: 'Solicitar demostración',
  },
  {
    art: 'portal',
    title: 'Su cliente, siempre al tanto',
    text: 'Avances, entregables y actas desde su propio portal.',
    href: sectionHref('plataforma'),
    action: 'Ver cómo funciona',
  },
  {
    art: 'movil',
    title: 'En el computador y en el celular',
    text: 'La misma información, donde esté su equipo.',
    href: sectionHref('plataforma'),
    action: 'Explorar ARZA ONE',
  },
  {
    art: 'indicadores',
    title: 'Decida con cifras de hoy',
    text: 'Indicadores que salen del trabajo diario, sin armar informes.',
    href: quoteHref('saas'),
    action: 'Pedir una presentación',
  },
  {
    art: 'software',
    title: '¿Necesita algo solo para usted?',
    text: 'Construimos software a la medida de su operación.',
    href: quoteHref('custom_software'),
    action: 'Cotizar a la medida',
  },
  {
    art: 'noticias',
    title: 'Lo nuevo de ARZA TECH',
    text: 'Lanzamientos, artículos y consejos para su empresa.',
    href: SITE_ENTRY_PATHS.news,
    action: 'Leer las noticias',
  },
];

function PromoCard({ promo }: { readonly promo: Promo }): JSX.Element {
  return (
    <li className="w-[min(82vw,23rem)] shrink-0 snap-start">
      <article className="site-tilt site-zoom relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card">
        <div className="flex flex-1 flex-col gap-3 p-6 sm:p-7">
          <h3 className="text-section text-balance">{promo.title}</h3>
          <p className="text-muted-foreground">{promo.text}</p>
          <Link
            href={promo.href}
            className="site-link mt-auto inline-flex min-h-11 items-center gap-1.5 self-start font-medium text-primary after:absolute after:inset-0"
          >
            {promo.action}
            <ArrowRight aria-hidden="true" className="site-arrow size-4" />
          </Link>
        </div>
        <div className="relative aspect-square overflow-hidden bg-muted">
          <SiteArt name={promo.art} sizes="(min-width: 40rem) 23rem, 82vw" />
        </div>
      </article>
    </li>
  );
}

const STEPS = [
  { label: 'Piezas anteriores', icon: ArrowLeft, direction: -1 },
  { label: 'Piezas siguientes', icon: ArrowRight, direction: 1 },
] as const;

function SlideButtons(props: { readonly onSlide: (direction: number) => void }): JSX.Element {
  return (
    <div className="flex gap-2">
      {STEPS.map(({ label, icon: Icon, direction }) => (
        <Button
          key={label}
          type="button"
          size="icon"
          variant="outline"
          aria-label={label}
          className="site-press size-12 rounded-full"
          onClick={() => {
            props.onSlide(direction);
          }}
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}

export function PromoSection(): JSX.Element {
  const list = useRef<HTMLUListElement>(null);
  const slide = (direction: number): void => {
    const element = list.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: 'smooth' });
  };
  return (
    <section
      aria-labelledby="promos-titulo"
      id="novedades"
      className="overflow-hidden border-t py-20 sm:py-28"
    >
      <div className="site-frame flex flex-col gap-12">
        <div className="site-reveal flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading id="promos-titulo" title="Lo que puede hacer con ARZA ONE" />
          <SlideButtons onSlide={slide} />
        </div>
        <ul
          ref={list}
          aria-label="Piezas de ARZA ONE"
          className="site-slider -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pt-2 pb-6"
        >
          {PROMOS.map((promo) => (
            <PromoCard key={promo.title} promo={promo} />
          ))}
        </ul>
      </div>
    </section>
  );
}
