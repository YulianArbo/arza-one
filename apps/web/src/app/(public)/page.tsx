import type { JSX } from 'react';

import { EntriesSection } from '../../features/site/entry-list';
import { PlatformShowcase } from '../../features/site/platform-showcase';
import {
  AccessBand,
  ContactSection,
  DeskSection,
  QuoteSection,
} from '../../features/site/service-sections';
import { Hero, ServicesSection } from '../../features/site/site-sections';

/** Inicio de la vitrina (B22A, boceto final). Lo que depende de otros bloques dice «Disponible pronto». */
export default function PublicHomePage(): JSX.Element {
  return (
    <>
      <Hero />
      <ServicesSection />
      <PlatformShowcase />
      <EntriesSection
        kind="project"
        id="proyectos"
        eyebrow="03 — Proyectos"
        title="Resultados que hablan por nosotros"
        allLabel="Ver todos los proyectos"
      />
      <EntriesSection
        kind="news"
        id="noticias"
        eyebrow="04 — Noticias y publicaciones"
        title="Lo nuevo en ARZA TECH"
        allLabel="Ver todas las noticias"
      />
      <QuoteSection />
      <DeskSection />
      <ContactSection />
      <AccessBand />
    </>
  );
}
