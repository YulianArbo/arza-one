'use client';

import {
  downloadLinkResponseSchema,
  entryListResponseSchema,
  siteCreatedResponseSchema,
  type Entry,
  type EntryEditorStep,
  type EntryKind,
  type EntryListResponse,
  type EntryReviewStep,
  type SaveEntry,
} from '@arza/contracts';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { useApiClient } from '../../lib/api/api-provider';
import { useAdminAction, type AdminAction } from '../administration/admin-action';
import { save as saveFile } from '../audit/audit-export-button';
import { whileScanning } from '../media/image-upload';

// Consultas y acciones de los proyectos y las noticias del sitio (B49, E6). La API revisa el
// permiso, el aislamiento y que nadie apruebe lo que redactó.

export const ENTRIES_PATH = '/v1/site/entries';
const ENTRIES_KEY = ['website', 'entries'] as const;
const REASON = 'Los cambios del sitio web quedan en la auditoría.';

export function useEntries(kind: EntryKind): UseQueryResult<EntryListResponse> {
  const api = useApiClient();
  return useQuery({
    queryKey: [...ENTRIES_KEY, kind],
    queryFn: ({ signal }) =>
      api.get(`${ENTRIES_PATH}?kind=${kind}`, { schema: entryListResponseSchema, signal }),
  });
}

/** Crea el borrador o guarda la edición con la versión que se vio. */
export function useSaveEntry(
  entry: Entry | null,
  onSaved: () => void,
): AdminAction<SaveEntry, unknown> {
  const api = useApiClient();
  return useAdminAction<SaveEntry, unknown>({
    run: (body, csrfToken) =>
      whileScanning<unknown>(() =>
        entry === null
          ? api.post(ENTRIES_PATH, { body, schema: siteCreatedResponseSchema, csrfToken })
          : api.patch(`${ENTRIES_PATH}/${entry.id}`, { body, version: entry.version, csrfToken }),
      ),
    invalidate: [ENTRIES_KEY],
    onSuccess: onSaved,
    reason: REASON,
  });
}

export type EntryMove =
  | { readonly group: 'edit'; readonly body: { readonly step: EntryEditorStep } }
  | { readonly group: 'review'; readonly body: { readonly step: EntryReviewStep } }
  | { readonly group: 'publish'; readonly body: { readonly publish_at: string | null } };

export function useEntryMove(entry: Entry, onDone?: () => void): AdminAction<EntryMove, unknown> {
  const api = useApiClient();
  return useAdminAction<EntryMove, unknown>({
    run: ({ group, body }, csrfToken) =>
      api.post(`${ENTRIES_PATH}/${entry.id}/actions/${group}`, {
        body,
        version: entry.version,
        csrfToken,
      }),
    invalidate: [ENTRIES_KEY],
    reason: REASON,
    ...(onDone === undefined ? {} : { onSuccess: onDone }),
  });
}

/** Descarga la autorización firmada del cliente, para revisarla antes de aprobar. */
export function useAuthorizationDownload(entry: Entry): AdminAction<undefined, unknown> {
  const api = useApiClient();
  return useAdminAction<undefined, unknown>({
    run: async (_args, csrfToken) => {
      const link = await api.post(`${ENTRIES_PATH}/${entry.id}/authorization/download-link`, {
        body: {},
        schema: downloadLinkResponseSchema,
        csrfToken,
      });
      const content = await api.fetchFile(link.url);
      saveFile({ fileName: `autorizacion-${entry.slug}`, content });
    },
    invalidate: [],
    successMessage: null,
    reason: REASON,
  });
}
