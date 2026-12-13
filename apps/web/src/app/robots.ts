import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

import { siteRobots } from '../features/site/site-map';
import { siteOrigin } from '../features/site/site-origin';
import { loadWebEnv } from '../lib/config/web-env';

/** robots.txt (12/2026): qué pueden rastrear los buscadores y dónde está el mapa del sitio. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  return siteRobots(siteOrigin((await headers()).get('host'), loadWebEnv()));
}
