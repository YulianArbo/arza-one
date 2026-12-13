import type { Metadata } from 'next';

import { SITE_SUMMARY } from './site-content';

// Metadatos comunes de la vitrina (12/2026): la dirección base para que las URL sean completas, la
// etiqueta canónica de cada página y la tarjeta que aparece al compartir el enlace (Open Graph y X).
// La imagen de la tarjeta la agrega Next.js desde opengraph-image.tsx.

export function siteMetadata(origin: string, path: string | null): Metadata {
  const page = path === null ? {} : { url: path };
  return {
    metadataBase: new URL(origin),
    ...(path === null ? {} : { alternates: { canonical: path } }),
    openGraph: {
      type: 'website',
      siteName: 'ARZA ONE',
      locale: 'es_CO',
      title: SITE_SUMMARY.title,
      description: SITE_SUMMARY.description,
      ...page,
    },
    twitter: {
      card: 'summary_large_image',
      title: SITE_SUMMARY.title,
      description: SITE_SUMMARY.description,
    },
  };
}
