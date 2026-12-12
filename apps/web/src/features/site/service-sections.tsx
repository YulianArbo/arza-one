import { Button } from '@arza/ui';
import {
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  SquareUser,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { COMPANY } from './site-content';
import { ContactForm, QuoteForm } from './site-forms';
import { SectionHeading } from './site-sections';

// Cotización y contacto (B41) y acceso a la plataforma en la vitrina (B22A; ajuste de la vitrina,
// 12/2026). Los formularios son los vigentes: validación, autorización y acuse no cambian.

export function QuoteSection(): JSX.Element {
  return (
    <section
      aria-labelledby="cotizar-titulo"
      id="cotizar"
      className="site-frame grid gap-8 py-16 sm:py-20 lg:grid-cols-2"
    >
      <SectionHeading id="cotizar-titulo" eyebrow="Cotización" title="Cotice su proyecto">
        <p className="text-muted-foreground">
          Cuéntenos qué necesita. Un consultor revisa su solicitud y le responde con alcance, plazo
          y valor.
        </p>
      </SectionHeading>
      <div className="rounded-xl border bg-card p-6">
        <QuoteForm />
      </div>
    </section>
  );
}

const CONTACTS: readonly {
  readonly label: string;
  readonly value: string;
  readonly icon: LucideIcon;
}[] = [
  { label: 'Teléfono', value: COMPANY.phone, icon: Phone },
  { label: 'WhatsApp', value: COMPANY.whatsapp, icon: MessageCircle },
  { label: 'Correo', value: COMPANY.email, icon: Mail },
  { label: 'Oficina', value: COMPANY.address, icon: MapPin },
];

export function ContactSection(): JSX.Element {
  return (
    <section aria-labelledby="contacto-titulo" id="contacto" className="border-t bg-muted/40">
      <div className="site-frame flex flex-col gap-8 py-16 sm:py-20">
        <SectionHeading id="contacto-titulo" eyebrow="Contacto" title="Hablemos de su proyecto">
          <p className="text-muted-foreground">Atención: {COMPANY.hours}</p>
        </SectionHeading>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CONTACTS.map((contact) => (
            <li key={contact.label} className="flex flex-col gap-2 rounded-xl border bg-card p-5">
              <contact.icon aria-hidden="true" className="size-5 text-primary" />
              <span className="text-sm text-muted-foreground">{contact.label}</span>
              <span className="font-medium break-words">{contact.value}</span>
            </li>
          ))}
        </ul>
        <div className="max-w-3xl rounded-xl border bg-card p-6">
          <h3 className="mb-4 text-lg font-semibold">Escríbanos</h3>
          <ContactForm />
        </div>
      </div>
    </section>
  );
}

/** Franja final: el acceso de los equipos y el de los clientes van al mismo ingreso. */
export function AccessBand(): JSX.Element {
  return (
    <section aria-labelledby="acceso-titulo" id="acceso" className="border-t">
      <div className="site-frame flex flex-col gap-6 py-16 sm:py-20 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium tracking-[0.12em] text-primary uppercase">
            Acceso
          </span>
          <h2 id="acceso-titulo" className="text-title">
            Ingrese a su espacio
          </h2>
          <p className="max-w-xl text-muted-foreground">
            Siga sus proyectos, firme documentos y pida soporte. Cada cuenta entra a su espacio:
            ARZA ONE o el portal de clientes.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg" variant="outline">
            <Link href="/iniciar-sesion">
              <LogIn aria-hidden="true" />
              Ingresar a ARZA ONE
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/iniciar-sesion">
              <SquareUser aria-hidden="true" />
              Portal de clientes
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
