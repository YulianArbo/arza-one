import type { Metadata } from 'next';
import type { JSX } from 'react';

import { CampaignsSection, CareSection, ResourcesSection } from '../../features/site/care-sections';
import { ColombiaSection } from '../../features/site/colombia-section';
import { EntriesSection } from '../../features/site/entry-list';
import { IslandsSection } from '../../features/site/islands-section';
import { PlatformShowcase } from '../../features/site/platform-showcase';
import { PromoSection } from '../../features/site/promo-section';
import { AccessBand, ContactSection, QuoteSection } from '../../features/site/service-sections';
import { SITE_CAMPAIGNS, SITE_SUMMARY } from '../../features/site/site-content';
import { ServicesSection } from '../../features/site/services-section';
import { Hero } from '../../features/site/site-sections';
import { AboutTeaser, DemoBanner, FilmSection } from '../../features/site/story-sections';

export const metadata: Metadata = {
  title: { absolute: SITE_SUMMARY.title },
  description: SITE_SUMMARY.description,
};

/**
 * Inicio de la vitrina (B22A; ajuste de la vitrina, 12/2026): la promesa y la
 * plataforma primero, luego los servicios, la empresa, las noticias y los trámites públicos. Los ids de las secciones son
 * direcciones públicas (/#plataforma, /#servicios, /#proyectos, /#noticias, /#cotizar, /#contacto).
 */
export default function PublicHomePage(): JSX.Element {
  return (
    <>
      <Hero />
      <IslandsSection />
      <FilmSection />
      <PlatformShowcase />
      <PromoSection />
      <ServicesSection />
      <ColombiaSection />
      <CampaignsSection campaigns={SITE_CAMPAIGNS} />
      <DemoBanner />
      <AboutTeaser />
      <ResourcesSection>
        <EntriesSection
          kind="news"
          id="noticias"
          title="Noticias y publicaciones"
          allLabel="Ver todas las noticias"
        />
        <EntriesSection
          kind="project"
          id="proyectos"
          title="Proyectos publicados"
          allLabel="Ver todos los proyectos"
        />
      </ResourcesSection>
      <CareSection />
      <QuoteSection />
      <ContactSection />
      <AccessBand />
    </>
  );
}
