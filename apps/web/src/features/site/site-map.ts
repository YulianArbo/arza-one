import type { MetadataRoute } from 'next';

import { loadPublishedEntries } from './published-entry';
import { SITE_ENTRY_PATHS } from './site-content';

// Direcciones del mapa del sitio (B49, E6). Lo programado, lo retirado y los borradores no aparecen:
// la API solo entrega lo que un visitante puede ver.

export async function siteMapEntries(
  origin: string,
  apiUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<MetadataRoute.Sitemap> {
  const entries = await Promise.all([
    loadPublishedEntries(apiUrl, 'project', fetcher),
    loadPublishedEntries(apiUrl, 'news', fetcher),
    loadPublishedEntries(apiUrl, 'faq', fetcher),
  ]);
  const fixed = ['/', ...Object.values(SITE_ENTRY_PATHS)];
  return [
    ...fixed.map((path) => ({ url: `${origin}${path}` })),
    ...entries.flat().map((entry) => ({
      url: `${origin}${SITE_ENTRY_PATHS[entry.kind]}/${entry.slug}`,
      lastModified: entry.published_at,
    })),
  ];
}
