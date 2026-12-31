import type { Metadata } from 'next';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { AppModule } from '../../components/app-module';
import { BrandLogo } from '../../components/brand-logo';
import { ThemeMenu } from '../../components/theme-menu';

// Páginas que el cliente abre desde un enlace del correo, sin sesión (B23). Nunca indexables
// (numeral 15.6): la llave del enlace es privada.
export const metadata: Metadata = {
  title: { default: 'Cotización', template: '%s · ARZA ONE' },
  robots: { index: false, follow: false },
};

export default function ClientLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <AppModule module="enlaces" className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-8">
        <Link href="/" className="text-foreground">
          <BrandLogo className="h-7 w-auto" />
        </Link>
        <ThemeMenu />
      </header>
      {/* El recorte deja que el encabezado de color llegue a los bordes sin crear desborde. */}
      <main
        id="contenido"
        className="arza-main flex flex-1 justify-center overflow-x-clip px-(--page-x) pt-(--page-top) pb-8"
      >
        {children}
      </main>
      <footer className="flex justify-between gap-3 px-4 py-4 text-xs text-muted-foreground sm:px-8">
        <span>ARZA ONE · ARZA TECH S.A.S.</span>
        <Link href="/legal/privacidad" className="hover:text-foreground">
          Privacidad
        </Link>
      </footer>
    </AppModule>
  );
}
