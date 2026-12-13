import type { Prisma } from '../../../generated/prisma/client.js';
import { recordSecurityEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';

// Siempre debe quedar al menos una cuenta vigente que administre la plataforma. Lo revisan Usuarios
// al inactivar una cuenta y Talento Humano al registrar y aplicar un retiro, porque el retiro
// desactiva la cuenta vinculada a la ficha (revisión de seguridad del 13/12/2026, hallazgo T1).

const PLATFORM_ADMIN_ROLE = 'ADMIN_PLATAFORMA';

/** Alerta: el trabajo diario no desactivó la última cuenta que administra la plataforma. */
export const LAST_PLATFORM_ADMIN_KEPT = 'iam.account.last_admin_kept';

const NO_REQUEST: RequestMeta = { ip: null, userAgent: null, correlationId: null };

export interface PlatformAdminAccount {
  readonly tenantId: string;
  readonly userId: string;
}

function inForce(at: Date): Prisma.UserRoleWhereInput {
  return {
    revokedAt: null,
    deletedAt: null,
    validFrom: { lte: at },
    OR: [{ validUntil: null }, { validUntil: { gt: at } }],
  };
}

/**
 * Verdadero si la cuenta tiene vigente el rol de administrador de la plataforma y ninguna otra
 * cuenta activa o bloqueada lo tiene. Toma un candado de la empresa hasta el fin de la transacción
 * para que dos retiros o inactivaciones simultáneos no se cuenten el uno al otro.
 */
export async function isLastPlatformAdmin(
  tx: TenantTransaction,
  account: PlatformAdminAccount,
  at: Date,
): Promise<boolean> {
  const role = { code: PLATFORM_ADMIN_ROLE, deletedAt: null };
  const holds = await tx.userRole.count({
    where: { userId: account.userId, role, ...inForce(at) },
  });
  if (holds === 0) return false;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`iam.platform-admins:${account.tenantId}`}, 0))`;
  const others = await tx.userRole.count({
    where: {
      role,
      ...inForce(at),
      user: { id: { not: account.userId }, status: { in: ['active', 'locked'] }, deletedAt: null },
    },
  });
  return others === 0;
}

/** Evento de seguridad y aviso a la administración y la Dirección (numeral 13.3). */
export async function alertLastPlatformAdminKept(
  tx: TenantTransaction,
  account: PlatformAdminAccount,
  at: Date,
): Promise<void> {
  await recordSecurityEvent(tx, {
    tenantId: account.tenantId,
    occurredAt: at,
    type: LAST_PLATFORM_ADMIN_KEPT,
    userId: account.userId,
    severity: 'high',
    detail: { user_id: account.userId, cause: 'offboarding' },
    meta: NO_REQUEST,
  });
  await addOutboxEvent(tx, {
    tenantId: account.tenantId,
    eventType: 'security.alert',
    actorId: null,
    occurredAt: at,
    payload: { type: LAST_PLATFORM_ADMIN_KEPT, user_id: account.userId },
  });
}
