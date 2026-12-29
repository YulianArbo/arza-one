import type { MetadataRoute } from 'next';

import { PRIVATE_PAGES } from '../../lib/security/security-headers';
import { ABOUT_PATH } from './about-content';
import { loadPublishedEntries } from './published-entry';
import { loadPublishedPageSlugs } from './published-page';
import { CONTACT_PATH, LEGAL_TEXTS, SITE_ENTRY_PATHS, legalPath } from './site-content';

// Direcciones del mapa del sitio (B49, E6; ampliado 12/2026 con los trámites, los textos legales y
// las páginas institucionales). Lo programado, lo retirado y los borradores no aparecen: la API solo
// entrega lo que un visitante puede ver.

/** Páginas públicas fijas: portada, listados, trámites y textos legales. */
const FIXED_PATHS: readonly string[] = [
  '/',
  ...Object.values(SITE_ENTRY_PATHS),
  '/pqrsf',
  '/derechos-del-titular',
  ABOUT_PATH,
  CONTACT_PATH,
  ...LEGAL_TEXTS.map(legalPath),
];

export async function siteMapEntries(
  origin: string,
  apiUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<MetadataRoute.Sitemap> {
  const [projects, news, faqs, pages] = await Promise.all([
    loadPublishedEntries(apiUrl, 'project', fetcher),
    loadPublishedEntries(apiUrl, 'news', fetcher),
    loadPublishedEntries(apiUrl, 'faq', fetcher),
    loadPublishedPageSlugs(apiUrl, fetcher),
  ]);
  return [
    ...[...new Set([...FIXED_PATHS, ...pages.map((slug) => `/${slug}`)])].map((path) => ({
      url: `${origin}${path}`,
    })),
    ...[...projects, ...news, ...faqs].map((entry) => ({
      url: `${origin}${SITE_ENTRY_PATHS[entry.kind]}/${entry.slug}`,
      lastModified: entry.published_at,
    })),
  ];
}

/**
 * Reglas para los robots: el sitio público se rastrea; la aplicación interna, el portal, el acceso
 * y los enlaces personales (firma, cotización, encuesta, baja, certificado) no. No es seguridad:
 * esas rutas ya exigen sesión o una llave, y responden con «noindex».
 */
export function siteRobots(origin: string): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/app', '/portal', ...PRIVATE_PAGES] },
    sitemap: `${origin}/sitemap.xml`,
  };
}
