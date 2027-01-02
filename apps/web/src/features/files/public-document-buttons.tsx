'use client';

import { Button } from '@arza/ui';
import { useMutation } from '@tanstack/react-query';
import type { JSX } from 'react';

import type { DownloadedFile } from '../../lib/api/api-client';
import { FormError } from '../access/form-alert';
import { save } from '../reports/save-file';
import { openContent } from './open-document';

/**
 * «Ver» y «Descargar» en las páginas públicas, sin sesión: la llave del correo viaja en el cuerpo de
 * la petición y nunca en una dirección, así que el PDF llega completo antes de abrirlo.
 */
export function PublicDocumentButtons(props: {
  readonly fetchDocument: () => Promise<DownloadedFile>;
  readonly viewLabel: string;
  readonly downloadLabel: string;
}): JSX.Element {
  const deliver = useMutation({
    mutationFn: async (handle: (file: DownloadedFile) => void) => {
      handle(await props.fetchDocument());
    },
  });
  const button = (label: string, handle: (file: DownloadedFile) => void): JSX.Element => (
    <Button
      type="button"
      variant="outline"
      disabled={deliver.isPending}
      onClick={() => {
        deliver.mutate(handle);
      }}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {button(props.viewLabel, openContent)}
        {button(props.downloadLabel, save)}
      </div>
      {deliver.isError ? <FormError error={deliver.error} /> : null}
    </div>
  );
}
