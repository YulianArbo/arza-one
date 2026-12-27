import { z } from 'zod';

import type { Handler } from './notice-types.js';

// Aviso de Finanzas (B52, etapa 5): hay parámetros tributarios o laborales por cargar o autorizar.

const payloadSchema = z.object({
  recipients: z.array(z.uuid()),
  pending: z.number().int(),
  missing: z.number().int(),
  year: z.number().int(),
});

const onParametersPending: Handler = (_tx, event) => {
  const { recipients, pending, missing, year } = payloadSchema.parse(event.payload);
  return Promise.resolve(
    recipients.map((userId) => ({
      userId,
      kind: 'fin_parameters_pending' as const,
      values: { pendientes: String(pending), por_cargar: String(missing), anio: String(year) },
      link: '/app/finanzas/parametros-tributarios',
    })),
  );
};

export const FINANCE_HANDLERS: Readonly<Record<string, Handler>> = {
  'fin.parameters.pending': onParametersPending,
};
