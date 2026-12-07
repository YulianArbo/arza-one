import type { AssignPosition } from '@arza/contracts';

import type { HrPositionAssignment } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { addDays, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import {
  auditPosition,
  createAssignment,
  positionInvalid,
  syncAccountPosition,
  type NewAssignment,
  type PositionActor,
} from './position-records.js';

// Cambios del cargo principal (B51): los usa la asignación manual de Talento Humano y el otrosí de
// cargo y salario firmado (E4.2), que rige desde su fecha de aplicación.

export function newAssignment(employeeId: string, input: AssignPosition): NewAssignment {
  return {
    employeeId,
    positionId: input.position_id,
    kind: input.kind,
    startsOn: input.starts_on,
    reason: input.reason,
  };
}

export async function lockEmployee(
  tx: TenantTransaction,
  tenantId: string,
  employeeId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`hr.position:${tenantId}:${employeeId}`}, 0))`;
}

export async function openAssignments(
  tx: TenantTransaction,
  employeeId: string,
): Promise<HrPositionAssignment[]> {
  return tx.hrPositionAssignment.findMany({
    where: { employeeId, endsOn: null, deletedAt: null },
  });
}

export async function closeAssignment(
  tx: TenantTransaction,
  row: HrPositionAssignment,
  endsOn: string,
  reason: string,
  version: number,
): Promise<void> {
  const { count } = await tx.hrPositionAssignment.updateMany({
    where: { id: row.id, version, endsOn: null },
    data: { endsOn: fromCalendarDate(endsOn), endReason: reason },
  });
  if (count !== 1) throw versionConflict();
}

/** El nuevo principal empieza en la fecha; el anterior termina el día antes. */
export async function replacePrimary(
  tx: TenantTransaction,
  actor: PositionActor,
  employee: { readonly id: string; readonly userId: string | null; readonly version: number },
  open: readonly HrPositionAssignment[],
  input: AssignPosition,
): Promise<string> {
  const current = open.find(({ kind }) => kind === 'primary');
  if (current !== undefined) {
    if (input.starts_on <= toCalendarDate(current.startsOn)) {
      throw positionInvalid('El nuevo cargo principal debe empezar después del actual.');
    }
    await closeAssignment(tx, current, addDays(input.starts_on, -1), input.reason, current.version);
  }
  const id = await createAssignment(tx, actor, newAssignment(employee.id, input));
  const { count } = await tx.hrEmployee.updateMany({
    where: { id: employee.id, version: employee.version, deletedAt: null },
    data: { positionId: input.position_id },
  });
  if (count !== 1) throw versionConflict();
  await syncAccountPosition(tx, actor, employee, input.position_id);
  await confirmOpenReview(tx, actor, employee.id);
  return id;
}

/** Cierra la revisión pendiente: Talento Humano ya decidió el cargo. */
export async function confirmOpenReview(
  tx: TenantTransaction,
  actor: PositionActor,
  employeeId: string,
): Promise<void> {
  if (actor.userId === null) return;
  const { count } = await tx.hrPositionReview.updateMany({
    where: { employeeId, status: 'open', deletedAt: null },
    data: { status: 'confirmed', confirmedBy: actor.userId, confirmedAt: actor.at },
  });
  if (count === 0) return;
  await auditPosition(tx, actor, 'hr.position.review_confirm', employeeId, {
    status: 'confirmed',
  });
}

function latest(a: string, b: string): string {
  return a > b ? a : b;
}

/**
 * Cargo principal nuevo por un otrosí firmado (B51, E4.2). Rige desde la fecha de aplicación, o
 * desde el día siguiente al inicio del cargo vigente si este empezó después. Un cargo adicional
 * igual al nuevo termina, porque pasa a ser el principal.
 */
export async function applyPrimaryChange(
  tx: TenantTransaction,
  actor: PositionActor,
  change: {
    readonly employeeId: string;
    readonly positionId: string;
    readonly startsOn: string;
    readonly reason: string;
  },
): Promise<void> {
  await lockEmployee(tx, actor.tenantId, change.employeeId);
  const employee = await tx.hrEmployee.findFirstOrThrow({
    where: { id: change.employeeId, deletedAt: null },
  });
  const open = await openAssignments(tx, employee.id);
  const current = open.find(({ kind }) => kind === 'primary');
  if (current?.positionId === change.positionId) return;
  const additional = open.find(
    ({ kind, positionId }) => kind === 'additional' && positionId === change.positionId,
  );
  if (additional !== undefined) {
    const endsOn = latest(addDays(change.startsOn, -1), toCalendarDate(additional.startsOn));
    await closeAssignment(tx, additional, endsOn, change.reason, additional.version);
  }
  const startsOn =
    current === undefined
      ? change.startsOn
      : latest(change.startsOn, addDays(toCalendarDate(current.startsOn), 1));
  await replacePrimary(tx, actor, employee, open, {
    position_id: change.positionId,
    kind: 'primary',
    starts_on: startsOn,
    reason: change.reason,
  });
}
