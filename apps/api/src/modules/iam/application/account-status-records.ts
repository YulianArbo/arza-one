import type { Prisma, User } from '../../../generated/prisma/client.js';
import { recordAuditEvent, recordSecurityEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import { revokeAllSessions } from '../infrastructure/accounts-store.js';
import { clearFactor, revokeRecoveryCodes } from '../infrastructure/second-factor-store.js';
import { userStateInvalid } from './access-messages.js';
import { recordPermissionChange } from './permission-change.js';

// Piezas comunes de inactivar y reactivar cuentas (B51, E2, decisiones 2 y 6). Reactivar devuelve
// la misma cuenta como invitada: sin contraseña, sin segundo factor y sin roles.

export interface StatusActor {
  readonly tenantId: string;
  readonly actorId: string;
  readonly meta: RequestMeta;
  readonly at: Date;
}

/** Evento de seguridad y alerta al responsable técnico y la Dirección (numeral 13.3). */
export async function recordStatusAlert(
  tx: TenantTransaction,
  by: StatusActor,
  alert: { readonly type: string; readonly userId: string },
): Promise<void> {
  await recordSecurityEvent(tx, {
    tenantId: by.tenantId,
    occurredAt: by.at,
    type: alert.type,
    userId: alert.userId,
    severity: 'high',
    detail: { user_id: alert.userId, actor_id: by.actorId },
    meta: by.meta,
  });
  await addOutboxEvent(tx, {
    tenantId: by.tenantId,
    eventType: 'security.alert',
    actorId: by.actorId,
    occurredAt: by.at,
    payload: { type: alert.type, user_id: alert.userId },
  });
}

/** Rol que administra la plataforma: siempre debe quedar al menos una cuenta que lo tenga. */
const PLATFORM_ADMIN_ROLE = 'ADMIN_PLATAFORMA';

function inForce(at: Date): Prisma.UserRoleWhereInput {
  return {
    revokedAt: null,
    deletedAt: null,
    validFrom: { lte: at },
    OR: [{ validUntil: null }, { validUntil: { gt: at } }],
  };
}

/** Rechaza dejar a la empresa sin ninguna cuenta vigente que administre la plataforma. */
export async function keepOnePlatformAdmin(
  tx: TenantTransaction,
  user: User,
  at: Date,
): Promise<void> {
  const role = { code: PLATFORM_ADMIN_ROLE, deletedAt: null };
  const holds = await tx.userRole.count({ where: { userId: user.id, role, ...inForce(at) } });
  if (holds === 0) return;
  const others = await tx.userRole.count({
    where: {
      role,
      ...inForce(at),
      user: { id: { not: user.id }, status: { in: ['active', 'locked'] }, deletedAt: null },
    },
  });
  if (others === 0) {
    throw userStateInvalid(
      'Es la última cuenta que administra la plataforma. Asigne ese rol a otra persona antes de inactivarla.',
    );
  }
}

/** Retira cada rol vigente de la cuenta; cada retiro queda en la auditoría. */
async function revokeAllRoles(tx: TenantTransaction, userId: string, by: StatusActor) {
  const assignments = await tx.userRole.findMany({
    where: { userId, revokedAt: null, deletedAt: null },
    include: { role: true },
  });
  for (const assignment of assignments) {
    await tx.userRole.update({
      where: { id: assignment.id },
      data: { revokedAt: by.at, revokedBy: by.actorId },
    });
    await recordPermissionChange(tx, {
      tenantId: by.tenantId,
      actorId: by.actorId,
      action: 'iam.role.revoke',
      entityType: 'iam_user',
      entityId: userId,
      changes: {
        role_code: assignment.role.code,
        assignment_id: assignment.id,
        cause: 'reactivation',
      },
      occurredAt: by.at,
      meta: by.meta,
    });
  }
  return assignments.length;
}

/**
 * Devuelve una cuenta inactiva como invitada: conserva identificador, número y correo; pierde la
 * contraseña, el segundo factor y los roles. La invitación la envía quien llama, al confirmar.
 */
export async function restoreAsInvited(
  tx: TenantTransaction,
  user: User,
  by: StatusActor & { readonly reason: string; readonly cause: 'admin' | 'rehire' },
): Promise<void> {
  if (user.status !== 'inactive') throw userStateInvalid('Solo se reactiva una cuenta inactiva.');
  const hadFactor = await clearFactor(tx, user.id);
  await revokeRecoveryCodes(tx, user.id, by.at);
  await revokeAllSessions(tx, user.id, 'account_deactivated', by.at);
  const rolesRevoked = await revokeAllRoles(tx, user.id, by);
  await tx.user.update({
    where: { id: user.id },
    data: { status: 'invited', passwordHash: null, passwordChangedAt: null, lockedUntil: null },
  });
  await recordAuditEvent(tx, {
    tenantId: by.tenantId,
    occurredAt: by.at,
    actor: { kind: 'user', id: by.actorId },
    action: 'iam.user.reactivate',
    entityType: 'iam_user',
    entityId: user.id,
    result: 'success',
    changes: {
      status: { from: 'inactive', to: 'invited' },
      reason: by.reason,
      cause: by.cause,
      roles_revoked: rolesRevoked,
      had_factor: hadFactor,
    },
    meta: by.meta,
  });
  await recordStatusAlert(tx, by, { type: 'iam.account.reactivated', userId: user.id });
}
