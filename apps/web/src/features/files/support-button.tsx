'use client';

import type { JSX } from 'react';

import { DocumentButtons } from './document-buttons';

/**
 * El soporte de un registro desde su propia pantalla, sin importar quién lo subió. `path` es la ruta
 * del soporte en su módulo, que exige su permiso.
 */
export function SupportButton(props: {
  readonly path: string;
  readonly context: string;
  readonly label?: string;
}): JSX.Element {
  return (
    <DocumentButtons
      path={`${props.path}/download-link`}
      viewLabel={props.label ?? 'Abrir soporte'}
      context={props.context}
    />
  );
}
