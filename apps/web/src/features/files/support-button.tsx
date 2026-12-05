'use client';

import { downloadLinkResponseSchema, type DownloadLinkResponse } from '@arza/contracts';
import { Button } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';

/**
 * Abre el soporte de un registro desde su propia pantalla, sin importar quién lo subió. `path` es la
 * ruta del soporte en su módulo, que exige su permiso; el enlace vence a los cinco minutos.
 */
export function SupportButton(props: {
  readonly path: string;
  readonly context: string;
  readonly label?: string;
}): JSX.Element {
  const api = useApiClient();
  const open = useAdminAction<undefined, DownloadLinkResponse>({
    run: (_args, csrfToken) =>
      api.post(`${props.path}/download-link`, {
        body: {},
        csrfToken,
        schema: downloadLinkResponseSchema,
      }),
    invalidate: [],
    successMessage: null,
    reason: 'Abrir un soporte queda en la auditoría.',
    onSuccess: ({ url }) => {
      window.open(url, '_self');
    },
  });
  const label = open.pending ? 'Abriendo…' : (props.label ?? 'Abrir soporte');
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`${label}: ${props.context}`}
        disabled={open.pending}
        onClick={() => {
          open.execute(undefined);
        }}
      >
        {label}
      </Button>
      {open.error === null ? null : <FormError error={open.error} />}
      {open.dialog}
    </div>
  );
}
