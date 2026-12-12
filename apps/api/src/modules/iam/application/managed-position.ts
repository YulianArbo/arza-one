import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { userNotFound, userStateInvalid } from './access-messages.js';

// Cargo de la cuenta que administra Talento Humano (B51, decisión 3). La ficha del colaborador
// manda: cada cambio del cargo principal vigente llega aquí y la cuenta lo copia. Mientras la
// cuenta tenga ficha activa, Usuarios solo muestra el cargo.

export interface ManagedPositionChange {
  readonly tenantId: string;
  readonly actorId: string | null;
  readonly at: Date;
  readonly meta: RequestMeta | null;
  readonly userId: string;
  /** Cargo principal vigente de la ficha. */
  readonly positionId: string;
}

export interface ManagedPositionRelease {
  readonly tenantId: string;
  readonly actorId: string | null;
  readonly at: Date;
  readonly meta: RequestMeta | null;
  readonly userId: string;
}

/** Cuenta interna que puede recibir una ficha de colaborador. */
export interface LinkableAccount {
  readonly id: string;
  readonly displayName: string | null;
  readonly email: string;
  readonly accountNumber: string | null;
  readonly partyId: string | null;
  /** Una cuenta inactiva se reactiva al vincularla: es el reingreso de la persona (B51, E2). */
  readonly status: string;
}

const LINKABLE_STATUS = ['invited', 'active', 'locked', 'inactive'];

function actorOf(actorId: string | null) {
  return actorId === null
    ? ({ kind: 'system' } as const)
    : ({ kind: 'user', id: actorId } as const);
}

/** Copia en la cuenta el cargo principal de la ficha y la marca como administrada. */
export async function setManagedPosition(
  tx: TenantTransaction,
  change: ManagedPositionChange,
): Promise<void> {
  const user = await tx.user.findFirst({
    where: { id: change.userId, deletedAt: null },
    select: { kind: true, positionId: true, positionManaged: true },
  });
  if (user === null) throw userNotFound();
  if (user.kind !== 'internal') {
    throw userStateInvalid('Solo las personas internas ocupan un cargo del organigrama.');
  }
  if (user.positionId === change.positionId && user.positionManaged) return;
  await tx.user.update({
    where: { id: change.userId },
    data: { positionId: change.positionId, positionManaged: true },
  });
  await recordAuditEvent(tx, {
    tenantId: change.tenantId,
    occurredAt: change.at,
    actor: actorOf(change.actorId),
    action: 'iam.user.position',
    entityType: 'iam_user',
    entityId: change.userId,
    result: 'success',
    changes: {
      position: { from: user.positionId, to: change.positionId },
      managed_by: 'hr',
    },
    meta: change.meta,
  });
}

/** Al retiro, Usuarios vuelve a administrar el cargo de la cuenta. */
export async function releaseManagedPosition(
  tx: TenantTransaction,
  release: ManagedPositionRelease,
): Promise<void> {
  const { count } = await tx.user.updateMany({
    where: { id: release.userId, positionManaged: true, deletedAt: null },
    data: { positionManaged: false },
  });
  if (count === 0) return;
  await recordAuditEvent(tx, {
    tenantId: release.tenantId,
    occurredAt: release.at,
    actor: actorOf(release.actorId),
    action: 'iam.user.position_release',
    entityType: 'iam_user',
    entityId: release.userId,
    result: 'success',
    changes: { managed_by: { from: 'hr', to: null } },
    meta: release.meta,
  });
}

/** Cuentas internas cuyo cargo no administra ninguna ficha, incluidas las inactivas. */
export async function linkableAccounts(tx: TenantTransaction): Promise<LinkableAccount[]> {
  return tx.user.findMany({
    where: {
      kind: 'internal',
      status: { in: LINKABLE_STATUS },
      positionManaged: false,
      deletedAt: null,
    },
    select: {
      id: true,
      displayName: true,
      email: true,
      accountNumber: true,
      partyId: true,
      status: true,
    },
    orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
    take: 500,
  });
}

/** La cuenta indicada, si puede recibir una ficha; null en otro caso. */
export async function linkableAccount(
  tx: TenantTransaction,
  userId: string,
): Promise<LinkableAccount | null> {
  return tx.user.findFirst({
    where: {
      id: userId,
      kind: 'internal',
      status: { in: LINKABLE_STATUS },
      positionManaged: false,
      deletedAt: null,
    },
    select: {
      id: true,
      displayName: true,
      email: true,
      accountNumber: true,
      partyId: true,
      status: true,
    },
  });
}
