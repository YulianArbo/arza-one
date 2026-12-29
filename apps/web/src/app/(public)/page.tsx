import type { Metadata } from 'next';
import type { JSX } from 'react';

import { AccessSection } from '../../features/site/access-section';
import { ClosingSection } from '../../features/site/closing-section';
import { CountryRulesSection } from '../../features/site/country-rules';
import { PublicationsSection } from '../../features/site/entry-list';
import { HeroPosters } from '../../features/site/hero-posters';
import { MobileBar } from '../../features/site/mobile-bar';
import { PlatformShowcase } from '../../features/site/platform-showcase';
import { QuoteSection } from '../../features/site/quote-form';
import { ServicesSection } from '../../features/site/services-section';
import { ShortcutBand } from '../../features/site/shortcut-band';
import { SITE_SUMMARY } from '../../features/site/site-content';
import { VerifySection } from '../../features/site/verify-section';
import { WordBand } from '../../features/site/word-band';

export const metadata: Metadata = {
  title: { absolute: SITE_SUMMARY.title },
  description: SITE_SUMMARY.description,
};

/**
 * Inicio de la vitrina «Retícula viva» (12/2026). Los ids de las secciones son direcciones públicas
 * (/#plataforma, /#servicios, /#cotizar, /#publicaciones, /#verificar…); las anteriores (/#noticias,
 * /#proyectos, /#contacto, /#acceso) caen en la sección que las reemplaza.
 */
export default function PublicHomePage(): JSX.Element {
  return (
    <>
      <HeroPosters />
      <ShortcutBand />
      <PlatformShowcase />
      <WordBand />
      <CountryRulesSection />
      <ServicesSection />
      <QuoteSection />
      <PublicationsSection />
      <AccessSection />
      <VerifySection />
      <ClosingSection />
      <MobileBar />
    </>
  );
}
