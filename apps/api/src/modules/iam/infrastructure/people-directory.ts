import { isPermissionCode, type PermissionCode } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { activeRoles } from './access-store.js';

// Consultas de personas para el motor de flujos (B15): roles vigentes, aprobaciones delegadas y
// cargo. Los demás módulos las piden por el índice de iam; nunca leen las tablas iam_.

/** Códigos de los roles vigentes de la persona. */
export async function activeRoleCodes(
  tx: TenantTransaction,
  userId: string,
  now: Date,
): Promise<string[]> {
  return (await activeRoles(tx, userId, now)).map((role) => role.code);
}

export interface ReceivedDelegation {
  readonly fromUserId: string;
  readonly permissions: readonly PermissionCode[];
}

/** Aprobaciones que otras personas delegaron en esta y que hoy están vigentes (B10). */
export async function delegationsTo(
  tx: TenantTransaction,
  userId: string,
  now: Date,
): Promise<ReceivedDelegation[]> {
  const rows = await tx.delegation.findMany({
    where: {
      toUserId: userId,
      deletedAt: null,
      revokedAt: null,
      startsAt: { lte: now },
      endsAt: { gt: now },
    },
    select: { fromUserId: true, scope: true },
  });
  return rows.map((row) => ({
    fromUserId: row.fromUserId,
    permissions: (Array.isArray(row.scope) ? row.scope : []).flatMap((code) =>
      typeof code === 'string' && isPermissionCode(code) ? [code] : [],
    ),
  }));
}

/** Cargo de la persona, o null si no tiene. */
export async function hasAccountForParty(tx: TenantTransaction, partyId: string): Promise<boolean> {
  return (await tx.user.count({ where: { partyId } })) > 0;
}

export async function positionOfUser(
  tx: TenantTransaction,
  userId: string,
): Promise<string | null> {
  const user = await tx.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { positionId: true },
  });
  return user?.positionId ?? null;
}

const ACTIVE_INTERNAL = { deletedAt: null, kind: 'internal', status: 'active' } as const;

/** Personas internas activas que ocupan el cargo, de la cuenta más antigua a la más nueva. */
export async function activeUsersInPosition(
  tx: TenantTransaction,
  positionId: string,
): Promise<string[]> {
  const users = await tx.user.findMany({
    where: { positionId, ...ACTIVE_INTERNAL },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });
  return users.map((user) => user.id);
}

/** Nombres de las personas activas de cada cargo, en una sola consulta (organigrama, B49). */
export async function activeOccupants(
  tx: TenantTransaction,
  positionIds: readonly string[],
): Promise<Map<string, string[]>> {
  const occupants = new Map<string, string[]>();
  if (positionIds.length === 0) return occupants;
  const users = await tx.user.findMany({
    where: { positionId: { in: [...new Set(positionIds)] }, ...ACTIVE_INTERNAL },
    select: { positionId: true, displayName: true, email: true },
    orderBy: { createdAt: 'asc' },
  });
  for (const user of users) {
    if (user.positionId === null) continue;
    const names = occupants.get(user.positionId) ?? [];
    names.push(user.displayName ?? user.email);
    occupants.set(user.positionId, names);
  }
  return occupants;
}

/** La persona es un colaborador interno con la cuenta activa. */
export async function isActiveInternalUser(
  tx: TenantTransaction,
  userId: string,
): Promise<boolean> {
  return (await tx.user.count({ where: { id: userId, ...ACTIVE_INTERNAL } })) > 0;
}

/** Colaborador interno activo con ese correo, o null. */
export async function activeInternalUserByEmail(
  tx: TenantTransaction,
  email: string,
): Promise<string | null> {
  const user = await tx.user.findFirst({
    where: { email, ...ACTIVE_INTERNAL },
    select: { id: true },
  });
  return user?.id ?? null;
}

/** De los códigos dados, los de roles que existen en la empresa. */
export async function existingRoleCodes(
  tx: TenantTransaction,
  codes: readonly string[],
): Promise<Set<string>> {
  if (codes.length === 0) return new Set();
  const roles = await tx.role.findMany({
    where: { code: { in: [...new Set(codes)] }, deletedAt: null },
    select: { code: true },
  });
  return new Set(roles.map((role) => role.code));
}

/** Un colaborador interno activo y, si está vinculado, su persona en Terceros. */
export interface Collaborator {
  readonly id: string;
  readonly email: string;
  readonly displayName: string | null;
  readonly partyId: string | null;
}

/** Colaboradores internos activos, por nombre; con ids, solo los indicados. */
export async function activeCollaborators(
  tx: TenantTransaction,
  ids?: readonly string[],
): Promise<Collaborator[]> {
  return tx.user.findMany({
    where: { ...ACTIVE_INTERNAL, ...(ids === undefined ? {} : { id: { in: [...new Set(ids)] } }) },
    select: { id: true, email: true, displayName: true, partyId: true },
    orderBy: [{ displayName: 'asc' }, { email: 'asc' }],
    take: 500,
  });
}
