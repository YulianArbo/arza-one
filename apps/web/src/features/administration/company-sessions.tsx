'use client';

import { closedSessionsResponseSchema } from '@arza/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@arza/ui';
import type { JSX } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError, FormSuccess } from '../access/form-alert';
import { usePermissions } from '../session/permissions';
import { useAdminAction } from './admin-action';
import { ADMIN_KEYS } from './queries';

function useCloseAll() {
  const api = useApiClient();
  return useAdminAction<undefined, { readonly closed: number }>({
    run: (_none, csrfToken) =>
      api.post('/v1/sessions/actions/revoke-all', {
        body: {},
        schema: closedSessionsResponseSchema,
        csrfToken,
      }),
    invalidate: [ADMIN_KEYS.users],
    successMessage: null,
  });
}

/** Respuesta a un incidente (numeral 15.7): todos vuelven a iniciar sesión, menos quien lo pide. */
export function CompanySessionsCard(): JSX.Element | null {
  const canClose = usePermissions().can('iam.session.revoke');
  const close = useCloseAll();
  if (!canClose) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Sesiones de la empresa</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Úselo si sospecha que alguien entró sin permiso. Todas las personas, también los clientes
          del portal, tendrán que iniciar sesión de nuevo. La suya sigue abierta.
        </p>
        {close.error === null ? null : <FormError error={close.error} />}
        {close.result === undefined ? null : (
          <FormSuccess message={`Sesiones cerradas: ${String(close.result.closed)}.`} />
        )}
        <ConfirmActionButton
          label="Cerrar todas las sesiones de la empresa"
          title="¿Cerrar todas las sesiones de la empresa?"
          description="Quien tenga un formulario sin guardar perderá lo que escribió. Queda en la auditoría."
          confirmLabel="Sí, cerrar todas"
          variant="destructive"
          disabled={close.pending}
          onConfirm={() => {
            close.execute(undefined);
          }}
        />
        {close.dialog}
      </CardContent>
    </Card>
  );
}
