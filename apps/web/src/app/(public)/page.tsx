import type { JSX } from 'react';

import { CampaignsSection, CareSection, ResourcesSection } from '../../features/site/care-sections';
import { EntriesSection } from '../../features/site/entry-list';
import { PlatformShowcase } from '../../features/site/platform-showcase';
import { AccessBand, ContactSection, QuoteSection } from '../../features/site/service-sections';
import { SITE_CAMPAIGNS } from '../../features/site/site-content';
import { Hero, ServicesSection } from '../../features/site/site-sections';

/**
 * Inicio de la vitrina (B22A; ajuste de la vitrina, 12/2026): ARZA ONE primero, luego los
 * servicios de ARZA TECH, los recursos y los trámites públicos. Los ids de las secciones son
 * direcciones públicas (/#plataforma, /#servicios, /#proyectos, /#noticias, /#cotizar, /#contacto).
 */
export default function PublicHomePage(): JSX.Element {
  return (
    <>
      <Hero />
      <PlatformShowcase />
      <CampaignsSection campaigns={SITE_CAMPAIGNS} />
      <ServicesSection />
      <ResourcesSection />
      <EntriesSection
        kind="project"
        id="proyectos"
        eyebrow="Proyectos"
        title="Resultados que hablan por nosotros"
        allLabel="Ver todos los proyectos"
      />
      <EntriesSection
        kind="news"
        id="noticias"
        eyebrow="Noticias y publicaciones"
        title="Lo nuevo en ARZA TECH"
        allLabel="Ver todas las noticias"
      />
      <CareSection />
      <QuoteSection />
      <ContactSection />
      <AccessBand />
    </>
  );
}
