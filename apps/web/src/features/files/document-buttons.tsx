'use client';

import { downloadLinkResponseSchema, type DownloadLinkResponse } from '@arza/contracts';
import { Button } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { save } from '../reports/save-file';
import { openDocument } from './open-document';

type Delivery = 'view' | 'download';

const IN_PROGRESS: Readonly<Record<Delivery, string>> = {
  view: 'Abriendo…',
  download: 'Descargando…',
};

interface DocumentButtonsProps {
  /** Ruta que entrega el enlace del documento, con el permiso de su módulo; vence en cinco minutos. */
  readonly path: string;
  readonly body?: object;
  /** De qué documento se trata, para quien usa lector de pantalla. */
  readonly context: string;
  readonly viewLabel?: string;
  readonly downloadLabel?: string;
  /** Nombre con el que se guarda; sin él, el del archivo. */
  readonly fileName?: string;
}

function useDelivery(props: DocumentButtonsProps) {
  const api = useApiClient();
  return useAdminAction<Delivery, DownloadLinkResponse>({
    run: async (delivery, csrfToken) => {
      const link = await api.post(props.path, {
        body: props.body ?? {},
        csrfToken,
        schema: downloadLinkResponseSchema,
      });
      if (delivery === 'download' && props.fileName !== undefined) {
        save({ fileName: props.fileName, content: await api.fetchFile(link.url) });
      }
      return link;
    },
    invalidate: [],
    successMessage: null,
    reason: 'Abrir un documento queda en la auditoría.',
    onSuccess: ({ url }, delivery) => {
      if (delivery === 'view') openDocument(url);
      else if (props.fileName === undefined) window.open(url, '_self');
    },
  });
}

/** «Ver» abre el documento en otra pestaña; «Descargar» lo guarda en el equipo. */
export function DocumentButtons(props: DocumentButtonsProps): JSX.Element {
  const [requested, setRequested] = useState<Delivery | null>(null);
  const deliver = useDelivery(props);
  const button = (delivery: Delivery, idleLabel: string): JSX.Element => {
    const pending = deliver.pending && requested === delivery;
    const label = pending ? IN_PROGRESS[delivery] : idleLabel;
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        action={idleLabel}
        pending={pending}
        failed={deliver.error !== null && requested === delivery}
        aria-label={`${label}: ${props.context}`}
        disabled={deliver.pending}
        onClick={() => {
          setRequested(delivery);
          deliver.execute(delivery);
        }}
      >
        {label}
      </Button>
    );
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        {button('view', props.viewLabel ?? 'Ver')}
        {button('download', props.downloadLabel ?? 'Descargar')}
      </div>
      {deliver.error === null ? null : <FormError error={deliver.error} />}
      {deliver.dialog}
    </div>
  );
}
