import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

import { siteMapEntries } from '../features/site/site-map';
import { siteOrigin } from '../features/site/site-origin';
import { loadWebEnv } from '../lib/config/web-env';

/** Mapa del sitio (B49, E6): páginas fijas y lo publicado (proyectos, noticias, páginas). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const env = loadWebEnv();
  return siteMapEntries(siteOrigin((await headers()).get('host'), env), env.API_URL);
}
