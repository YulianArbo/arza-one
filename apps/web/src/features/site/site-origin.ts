import type { WebEnv } from '../../lib/config/web-env';

// Dirección pública del sitio para el mapa, el robots.txt, la etiqueta canónica y la tarjeta al
// compartir. Sale del dominio con que llegó la visita (Caddy lo conserva): en local es http y en
// pruebas y producción, https.

/** Cabecera que el proxy agrega con la ruta de la página, para la etiqueta canónica. */
export const SITE_PATH_HEADER = 'x-site-path';

export function siteOrigin(host: string | null, env: Pick<WebEnv, 'APP_ENV'>): string {
  const protocol = env.APP_ENV === 'local' ? 'http' : 'https';
  return `${protocol}://${host ?? 'localhost'}`;
}
