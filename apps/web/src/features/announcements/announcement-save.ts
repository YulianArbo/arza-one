'use client';

import {
  announcementSchema,
  createdResponseSchema,
  type Announcement,
  type AnnouncementRequest,
} from '@arza/contracts';

import { useApiClient } from '../../lib/api/api-provider';
import { useAdminAction, type AdminAction } from '../administration/admin-action';
import { whileScanning } from '../media/image-upload';
import { ANNOUNCEMENTS_PATH, ANNOUNCEMENT_KEYS } from './announcement-queries';

// Guardar un comunicado (B36A). La imagen se sube primero y el antivirus tarda unos segundos:
// mientras la revisa, la API responde «todavía en revisión» y la web vuelve a intentar.

/** Crea el comunicado o guarda la edición con la versión que se vio. */
export function useSaveAnnouncement(
  announcement: Announcement | null,
  onSaved: () => void,
): AdminAction<AnnouncementRequest, unknown> {
  const api = useApiClient();
  return useAdminAction<AnnouncementRequest, unknown>({
    run: (body, csrfToken) =>
      whileScanning(() =>
        announcement === null
          ? api.post(ANNOUNCEMENTS_PATH, { body, schema: createdResponseSchema, csrfToken })
          : api.patch(`${ANNOUNCEMENTS_PATH}/${announcement.id}`, {
              body,
              version: announcement.version,
              schema: announcementSchema,
              csrfToken,
            }),
      ),
    invalidate: [ANNOUNCEMENT_KEYS.list],
    successMessage: 'El comunicado quedó guardado.',
    reason: 'Los comunicados se publican en la pantalla de acceso.',
    onSuccess: onSaved,
  });
}

/** Terminar un comunicado antes de su fecha de fin. */
export function useEndAnnouncement(): AdminAction<Announcement, unknown> {
  const api = useApiClient();
  return useAdminAction<Announcement, unknown>({
    run: (announcement, csrfToken) =>
      api.post(`${ANNOUNCEMENTS_PATH}/${announcement.id}/end`, {
        body: {},
        version: announcement.version,
        csrfToken,
      }),
    invalidate: [ANNOUNCEMENT_KEYS.list],
    successMessage: 'El comunicado quedó terminado.',
    reason: 'Los comunicados se publican en la pantalla de acceso.',
  });
}
