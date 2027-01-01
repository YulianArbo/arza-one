'use client';

import {
  breakMaterialListResponseSchema,
  myBreaksSchema,
  ownBreakSchema,
  type BreakMaterial,
  type MyBreaks,
  type OwnBreak,
} from '@arza/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { useAdminAction, type AdminAction } from '../administration/admin-action';
import { SST_KEY, useSstQuery } from '../sst/sst-queries';

// Consultas y acciones de las pausas activas propias (B53).

export const MY_BREAKS = '/v1/sst/me/breaks';

export function useMyBreaks(enabled = true): UseQueryResult<MyBreaks> {
  return useSstQuery(MY_BREAKS, myBreaksSchema, enabled);
}

export function useBreakMaterials(): UseQueryResult<{ data: BreakMaterial[] }> {
  return useSstQuery(`${MY_BREAKS}/materials`, breakMaterialListResponseSchema);
}

/** Sin aviso de «guardado»: la pantalla misma muestra el cambio. */
const QUIET = { invalidate: [SST_KEY], successMessage: null } as const;

/** Empieza una pausa guiada; un reintento no crea otra. */
export function useStartBreak(): AdminAction<string, OwnBreak> {
  const api = useApiClient();
  const [key, setKey] = useState(() => crypto.randomUUID());
  return useAdminAction({
    ...QUIET,
    run: (materialId: string, csrfToken) =>
      api.post(`${MY_BREAKS}/actions/start`, {
        body: { material_id: materialId },
        csrfToken,
        idempotencyKey: key,
        schema: ownBreakSchema,
      }),
    onSuccess: () => {
      setKey(crypto.randomUUID());
    },
  });
}

export type RunStep = 'pause' | 'resume' | 'finish';

/** Detiene, sigue o termina la pausa en curso. */
export function useRunStep(
  open: OwnBreak,
  onDone: (result: OwnBreak) => void,
): AdminAction<RunStep, OwnBreak> {
  const api = useApiClient();
  return useAdminAction({
    ...QUIET,
    run: (step: RunStep, csrfToken) =>
      api.post(`${MY_BREAKS}/${open.id}/actions/${step}`, {
        body: {},
        csrfToken,
        version: open.version,
        schema: ownBreakSchema,
      }),
    onSuccess: onDone,
  });
}
