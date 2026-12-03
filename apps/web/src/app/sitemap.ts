import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

import { siteMapEntries } from '../features/site/site-map';
import { loadWebEnv } from '../lib/config/web-env';

/** Mapa del sitio (B49, E6): la portada y los proyectos y las noticias publicados. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const request = await headers();
  const env = loadWebEnv();
  const protocol = env.APP_ENV === 'local' ? 'http' : 'https';
  return siteMapEntries(`${protocol}://${request.get('host') ?? 'localhost'}`, env.API_URL);
}
