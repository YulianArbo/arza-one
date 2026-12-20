import type { RegisteredNotice, RequestNotice } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { publishedNotices } from './consent-grant.js';
import { requestNoticeOutdated } from './privacy-messages.js';

// Aviso de privacidad de las PQRSF y de las solicitudes sobre datos personales (checklist B11): se
// muestra el vigente y se guarda la versión exacta que la persona vio. No haber publicado uno nunca
// impide presentar la solicitud.

const REQUEST_NOTICE_KEY = 'privacy_notice';

/** Lo que se guarda en la solicitud y lo que queda en su auditoría. */
export interface ShownNotice {
  readonly id: string | null;
  readonly changes: Readonly<Record<string, string | number>>;
}

/** Lo registra el equipo (correo, teléfono, en persona): no hubo pantalla que mostrara el aviso. */
export const NO_SHOWN_NOTICE: ShownNotice = { id: null, changes: {} };

/** El aviso vigente de la empresa, o null si todavía no publica uno. */
export async function currentRequestNotice(tx: TenantTransaction): Promise<RequestNotice | null> {
  const [notice] = await publishedNotices(tx, [REQUEST_NOTICE_KEY]);
  if (notice === undefined) return null;
  return {
    id: notice.id,
    title: notice.title,
    body: notice.body,
    version_number: notice.version_number,
  };
}

/**
 * Comprueba la versión que la persona dice haber visto. Solo vale la vigente de su empresa: si
 * cambió mientras llenaba el formulario, debe leer la nueva (409).
 */
export async function acceptShownNotice(
  tx: TenantTransaction,
  noticeId: string | null | undefined,
): Promise<ShownNotice> {
  if (noticeId === undefined) return { id: null, changes: { privacy_notice: 'not_reported' } };
  if (noticeId === null) return { id: null, changes: { privacy_notice: 'not_published' } };
  const current = await currentRequestNotice(tx);
  if (current?.id !== noticeId) throw requestNoticeOutdated();
  return {
    id: current.id,
    changes: { privacy_notice: 'shown', privacy_notice_version: current.version_number },
  };
}

/**
 * La versión registrada, para la ficha. Antes de B11 se guardaba otro texto que la persona no veía
 * en pantalla (la autorización de contactos o la política): ese no se presenta como mostrado.
 */
export async function registeredNotice(
  tx: TenantTransaction,
  noticeId: string | null,
): Promise<RegisteredNotice> {
  if (noticeId === null) return null;
  const row = await tx.privacyNotice.findFirst({
    where: { id: noticeId, key: REQUEST_NOTICE_KEY },
    select: { title: true, versionNumber: true },
  });
  return row === null ? null : { title: row.title, version_number: row.versionNumber };
}
