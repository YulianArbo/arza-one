import { expect, it } from 'vitest';

import { siteRobots } from './site-map';
import { siteMetadata } from './site-metadata';
import { siteOrigin } from './site-origin';

// Terminaciones de la vitrina para buscadores y para compartir enlaces (12/2026): dirección
// pública, robots.txt, etiqueta canónica y tarjeta Open Graph.

it('la dirección pública usa https salvo en el equipo local', () => {
  expect(siteOrigin('www.sitio.test', { APP_ENV: 'production' })).toBe('https://www.sitio.test');
  expect(siteOrigin('localhost:3000', { APP_ENV: 'local' })).toBe('http://localhost:3000');
});

it('robots.txt deja rastrear lo público, cierra lo privado y declara el mapa', () => {
  const robots = siteRobots('https://www.sitio.test');
  const rule = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules;
  expect(rule?.allow).toBe('/');
  expect(rule?.disallow).toEqual(expect.arrayContaining(['/app', '/portal', '/firmar', '/baja']));
  expect(rule?.disallow).not.toContain('/');
  expect(robots.sitemap).toBe('https://www.sitio.test/sitemap.xml');
});

it('cada página lleva su canónica y la tarjeta para compartir', () => {
  const metadata = siteMetadata('https://www.sitio.test', '/noticias');
  expect(String(metadata.metadataBase)).toBe('https://www.sitio.test/');
  expect(metadata.alternates?.canonical).toBe('/noticias');
  expect(metadata.openGraph).toMatchObject({
    url: '/noticias',
    siteName: 'ARZA ONE',
    locale: 'es_CO',
  });
  expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' });
});

it('sin la ruta no inventa una canónica', () => {
  const metadata = siteMetadata('https://www.sitio.test', null);
  expect(metadata.alternates).toBeUndefined();
  expect(metadata.openGraph).not.toHaveProperty('url');
});
