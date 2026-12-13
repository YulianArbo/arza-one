import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import { expireAllPendingLinks, revokeAllSessions } from '../infrastructure/accounts-store.js';
import { userStateInvalid } from './access-messages.js';
import { isLastPlatformAdmin } from './platform-admins.js';

// Retiro del colaborador (numeral 15.1 «Retiro», B36 decisión 9): terminado el último día laborado,
// la cuenta queda inactiva, se cierran todas sus sesiones y se vencen sus enlaces pendientes
// (hallazgo T2). Lo pide Talento humano por este índice; el trabajo diario lo hace solo, sin
// persona que actúe. Nunca desactiva la última cuenta que administra la plataforma (hallazgo T1
// de la revisión de seguridad del 13/12/2026).

export interface AccessRevocation {
  readonly tenantId: string;
  readonly userId: string;
  /** Quien registró el retiro, o null si lo hace el trabajo diario. */
  readonly actorId: string | null;
  readonly at: Date;
}

async function keepPlatformAdmin(
  tx: TenantTransaction,
  revocation: AccessRevocation,
): Promise<void> {
  const account = { tenantId: revocation.tenantId, userId: revocation.userId };
  if (await isLastPlatformAdmin(tx, account, revocation.at)) {
    throw userStateInvalid(
      'Es la última cuenta que administra la plataforma. Asigne ese rol a otra persona antes del retiro.',
    );
  }
}

interface OffboardingRecord {
  readonly userId: string;
  readonly from: string;
  readonly sessionsClosed: number;
  readonly linksExpired: number;
}

async function recordOffboarding(
  tx: TenantTransaction,
  revocation: AccessRevocation,
  record: OffboardingRecord,
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: revocation.tenantId,
    occurredAt: revocation.at,
    actor:
      revocation.actorId === null ? { kind: 'system' } : { kind: 'user', id: revocation.actorId },
    action: 'iam.user.offboard',
    entityType: 'iam_user',
    entityId: record.userId,
    result: 'success',
    changes: {
      status: { from: record.from, to: 'inactive' },
      sessions_closed: record.sessionsClosed,
      links_expired: record.linksExpired,
    },
    meta: null,
  });
  await addOutboxEvent(tx, {
    tenantId: revocation.tenantId,
    actorId: revocation.actorId,
    occurredAt: revocation.at,
    eventType: 'iam.user.deactivated',
    payload: { id: record.userId, reason: 'offboarding' },
  });
}

/** Desactiva la cuenta, cierra sus sesiones y vence sus enlaces. Devuelve las sesiones cerradas. */
export async function revokeEmployeeAccess(
  tx: TenantTransaction,
  revocation: AccessRevocation,
): Promise<number> {
  const user = await tx.user.findFirst({
    where: { id: revocation.userId, kind: 'internal', deletedAt: null },
    select: { id: true, status: true },
  });
  if (user === null) return 0;
  if (user.status !== 'inactive') {
    await keepPlatformAdmin(tx, revocation);
    await tx.user.update({ where: { id: user.id }, data: { status: 'inactive' } });
  }
  const closed = await revokeAllSessions(tx, user.id, 'offboarding', revocation.at);
  const expired = await expireAllPendingLinks(tx, user.id, revocation.at);
  await recordOffboarding(tx, revocation, {
    userId: user.id,
    from: user.status,
    sessionsClosed: closed,
    linksExpired: expired,
  });
  return closed;
}
