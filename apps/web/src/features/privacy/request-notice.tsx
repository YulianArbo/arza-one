'use client';

import {
  PRIVACY_ERROR_CODES,
  requestNoticeInfoSchema,
  type RegisteredNotice,
  type RequestNotice,
} from '@arza/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { JSX } from 'react';

import { ApiError } from '../../lib/api/api-error';
import { useApiClient } from '../../lib/api/api-provider';

// Aviso de privacidad de las PQRSF y de las solicitudes sobre datos personales (checklist B11): se
// muestra abierto el vigente y se envía su versión. Si no hay uno publicado o no cargó, la solicitud
// se puede presentar igual: es un derecho de la persona.

const PATHS = {
  site: '/v1/public/privacy-requests/notice',
  portal: '/v1/portal/me/privacy-requests/notice',
} as const;

/** La versión que se mostró; sin el campo, la API anota que no se informó. */
interface ShownNoticeField {
  readonly notice_id?: string | null;
}

export interface ShownNotice {
  readonly notice: RequestNotice | null;
  /** Envía con la versión mostrada; si ya no es la vigente, trae la nueva para que la lea. */
  readonly send: <T>(run: (shown: ShownNoticeField) => Promise<T>) => Promise<T>;
}

export function isNoticeOutdated(error: unknown): boolean {
  return error instanceof ApiError && error.code === PRIVACY_ERROR_CODES.noticeOutdated;
}

export function useRequestNotice(place: keyof typeof PATHS): ShownNotice {
  const api = useApiClient();
  const client = useQueryClient();
  const queryKey = ['request-notice', place];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => api.get(PATHS[place], { schema: requestNoticeInfoSchema, signal }),
  });
  const shown: ShownNoticeField =
    query.data === undefined ? {} : { notice_id: query.data.notice?.id ?? null };
  return {
    notice: query.data?.notice ?? null,
    send: async (run) => {
      try {
        return await run(shown);
      } catch (error) {
        if (isNoticeOutdated(error)) await client.invalidateQueries({ queryKey });
        throw error;
      }
    },
  };
}

export function RequestNoticeText(props: {
  readonly notice: RequestNotice | null;
}): JSX.Element | null {
  const { notice } = props;
  if (notice === null) return null;
  return (
    <details open className="rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        {notice.title} (versión {notice.version_number})
      </summary>
      <p className="mt-2 whitespace-pre-line text-muted-foreground">{notice.body}</p>
    </details>
  );
}

/** Cómo se ve en la ficha interna la versión que quedó registrada. */
export function registeredNoticeLabel(notice: RegisteredNotice): string {
  return notice === null
    ? 'Sin aviso registrado'
    : `${notice.title} (versión ${String(notice.version_number)})`;
}
