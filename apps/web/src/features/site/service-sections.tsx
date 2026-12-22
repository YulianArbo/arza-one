import { Button } from '@arza/ui';
import { LogIn, SquareUser } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { SiteArt } from './site-art';
import { ContactForm, QuoteForm } from './site-forms';
import { ContactDetails } from './site-profile';
import { SectionHeading } from './site-sections';

// Cotización y contacto (B41) y acceso a la plataforma en la vitrina (B22A; ajuste de la vitrina,
// 12/2026). Los formularios son los vigentes: validación, autorización y acuse no cambian.

export function QuoteSection(): JSX.Element {
  return (
    <section
      aria-labelledby="cotizar-titulo"
      id="cotizar"
      className="overflow-x-clip py-20 sm:py-28"
    >
      <div className="site-frame grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-[calc(var(--site-header-height,4.5rem)+3rem)] lg:self-start">
          <SectionHeading id="cotizar-titulo" title="Cotice su proyecto">
            <p className="max-w-md text-lg text-muted-foreground">
              Cuéntenos qué necesita. Un consultor revisa su solicitud y le responde con alcance,
              plazo y valor.
            </p>
          </SectionHeading>
          <div className="site-tilt site-zoom relative mt-8 hidden aspect-square overflow-hidden rounded-2xl lg:block">
            <SiteArt name="comunidad" sizes="(min-width: 64rem) 36vw, 1px" />
          </div>
        </div>
        <div className="site-stage relative">
          <div className="site-panel relative rounded-2xl border bg-card p-6 sm:p-8">
            <QuoteForm />
          </div>
        </div>
      </div>
    </section>
  );
}

export function ContactSection(): JSX.Element {
  return (
    <section aria-labelledby="contacto-titulo" id="contacto" className="border-t bg-card">
      <div className="site-frame grid gap-12 py-20 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="flex flex-col gap-8">
          <SectionHeading id="contacto-titulo" title="Hablemos de su proyecto" />
          <ContactDetails />
        </div>
        <div className="rounded-2xl border bg-background p-6 sm:p-8">
          <h3 className="mb-6 text-card-title">Escríbanos</h3>
          <ContactForm />
        </div>
      </div>
    </section>
  );
}

function AccessActions(): JSX.Element {
  return (
    <div className="mt-2 flex w-full flex-col justify-center gap-3 min-[30rem]:w-auto min-[30rem]:flex-row">
      <Button className="site-press rounded-full px-7" asChild size="lg">
        <Link href="/iniciar-sesion">
          <LogIn aria-hidden="true" />
          Ingresar a ARZA ONE
        </Link>
      </Button>
      <Button
        className="site-press rounded-full border-brand-panel-muted/50 bg-transparent px-7 text-brand-panel-foreground hover:bg-white/10"
        asChild
        size="lg"
        variant="outline"
      >
        <Link href="/iniciar-sesion">
          <SquareUser aria-hidden="true" />
          Portal de clientes
        </Link>
      </Button>
    </div>
  );
}

/** Cierre: el acceso de los equipos y el de los clientes van al mismo ingreso. */
export function AccessBand(): JSX.Element {
  return (
    <section
      aria-labelledby="acceso-titulo"
      id="acceso"
      className="site-close relative overflow-hidden border-t bg-brand-panel text-brand-panel-foreground"
    >
      <div className="site-frame flex flex-col items-center gap-6 py-24 text-center sm:py-32 [--ring:var(--brand-accent)]">
        <h2 id="acceso-titulo" className="site-display max-w-[16ch]">
          Ingrese a su espacio
        </h2>
        <p className="max-w-xl text-lg text-brand-panel-muted">
          Siga sus proyectos, firme documentos y pida soporte. Cada cuenta entra a su espacio: ARZA
          ONE o el portal de clientes.
        </p>
        <AccessActions />
      </div>
    </section>
  );
}
