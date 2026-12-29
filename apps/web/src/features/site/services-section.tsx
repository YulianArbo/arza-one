import { SITE_SERVICES } from '@arza/contracts';
import Link from 'next/link';
import type { JSX } from 'react';

import { SERVICES, quoteHref } from './site-content';
import { GoIcon, SiteIcon } from './site-icons';
import { SectionHead } from './site-sections';

// Servicios de ARZA TECH (vitrina «Retícula viva», 12/2026): una fila por servicio, que lleva al
// formulario con ese servicio ya elegido.

export function ServicesSection(): JSX.Element {
  return (
    <section
      aria-labelledby="servicios-titulo"
      id="servicios"
      className="site-section overflow-x-clip border-t"
    >
      <div className="site-frame">
        <SectionHead id="servicios-titulo" title="También desarrollamos a la medida.">
          ARZA TECH diseña, construye y opera software para empresas colombianas.
        </SectionHead>
        <ul data-enter="rows" className="border-t">
          {SERVICES.map((service) => (
            <li key={service.key}>
              <Link href={quoteHref(service.key)} className="site-service">
                <span className="site-service-icon">
                  <SiteIcon name={service.key} />
                </span>
                <h3>
                  <span className="sr-only">Cotizar </span>
                  {SITE_SERVICES[service.key]}
                </h3>
                <p>{service.text}</p>
                <span className="site-square">
                  <GoIcon />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
