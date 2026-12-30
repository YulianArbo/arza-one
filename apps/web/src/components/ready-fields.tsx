'use client';

import type { JSX, ReactNode } from 'react';

import { useHydrated } from '../lib/hydration/use-hydrated';

/**
 * Campos de un formulario que ya viene dibujado en la página. Se activan cuando el navegador cargó
 * su lógica, como el botón de enviar: lo escrito antes se veía, pero el formulario no lo recibía.
 * Mientras tanto conservan su aspecto. No use esta pieza en el acceso: puede estorbar a los
 * gestores de contraseñas.
 */
export function ReadyFields({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <fieldset
      role="presentation"
      disabled={!useHydrated()}
      className="contents [&_:disabled]:cursor-wait! [&_:disabled]:opacity-100!"
    >
      {children}
    </fieldset>
  );
}
