import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { JSX, ReactNode } from 'react';

import { CookieConsentProvider } from '../../features/site/cookie-consent';
import { SiteChat } from '../../features/site/site-chat';
import { SiteFooter, SiteHeader } from '../../features/site/site-chrome';
import { SiteMotion } from '../../features/site/site-motion';
import { siteMetadata } from '../../features/site/site-metadata';
import { SITE_PATH_HEADER, siteOrigin } from '../../features/site/site-origin';
import { loadWebEnv } from '../../lib/config/web-env';
import './site.css';

export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  return siteMetadata(siteOrigin(request.get('host'), loadWebEnv()), request.get(SITE_PATH_HEADER));
}

/** Vitrina pública (B22A): encabezado y pie comunes a sus páginas, con el aviso de cookies (B41). */
export default function PublicLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <CookieConsentProvider>
      <div id="inicio" className="flex min-h-dvh flex-col">
        <a
          href="#contenido"
          className="sr-only z-50 rounded-md bg-action px-3 py-2 text-action-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Saltar al contenido
        </a>
        <SiteHeader />
        <main id="contenido" className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter />
        <SiteChat />
        <SiteMotion />
      </div>
    </CookieConsentProvider>
  );
}
