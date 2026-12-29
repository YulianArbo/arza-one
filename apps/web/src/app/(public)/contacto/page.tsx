import type { Metadata } from 'next';
import type { JSX } from 'react';

import { ContactForm } from '../../../features/site/site-forms';
import { ContactDetails } from '../../../features/site/site-profile';

export const metadata: Metadata = {
  title: 'Contacto',
  description: 'Escriba a ARZA TECH S.A.S. o comuníquese por los medios de contacto de la empresa.',
};

/** Contacto (B41; página propia desde la vitrina «Retícula viva», 12/2026). */
export default function ContactPage(): JSX.Element {
  return (
    <section className="site-frame grid items-start gap-12 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="flex flex-col gap-8">
        <header className="flex flex-col gap-4">
          <h1>Hablemos de su proyecto</h1>
          <p className="site-lead">
            Cuéntenos en qué le ayudamos. Le respondemos al correo que nos deje.
          </p>
        </header>
        <ContactDetails />
      </div>
      <div className="site-panel">
        <h2 className="mb-6 text-xl">Escríbanos</h2>
        <ContactForm />
      </div>
    </section>
  );
}
