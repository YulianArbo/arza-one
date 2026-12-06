import { HttpStatus } from '@nestjs/common';
import { HR_ERROR_CODES, type PositionAssignmentKind } from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { fromCalendarDate, positionsById } from '../../core/index.js';
import { releaseManagedPosition, setManagedPosition } from '../../iam/index.js';

// Asignaciones de cargo del colaborador (B51, E1). La ficha manda: el cargo principal vigente se
// copia en hr_employees.position_id (los lectores que ya existen) y en la cuenta, que de ahí saca el
// jefe inmediato. Los cargos adicionales no cambian quién es el jefe (decisión 4).

export interface PositionActor {
  readonly tenantId: string;
  readonly userId: string | null;
  readonly at: Date;
  readonly meta: RequestMeta | null;
}

export interface NewAssignment {
  readonly employeeId: string;
  readonly positionId: string;
  readonly kind: PositionAssignmentKind;
  /** Fecha de calendario (aaaa-mm-dd). */
  readonly startsOn: string;
  readonly reason: string;
}

export function positionInvalid(message: string): AppError {
  return new AppError(HttpStatus.UNPROCESSABLE_ENTITY, HR_ERROR_CODES.recordInvalid, message);
}

export function positionConflict(message: string): AppError {
  return new AppError(HttpStatus.CONFLICT, HR_ERROR_CODES.statusInvalid, message);
}

/** Cargo activo del organigrama, requisito para asignarlo. */
export async function assertAssignablePosition(
  tx: TenantTransaction,
  positionId: string,
): Promise<void> {
  const position = (await positionsById(tx, [positionId])).get(positionId);
  if (position?.isActive !== true) {
    throw positionInvalid('Elija un cargo activo del organigrama.');
  }
}

/** Crea la asignación y deja su auditoría. */
export async function createAssignment(
  tx: TenantTransaction,
  actor: PositionActor,
  assignment: NewAssignment,
): Promise<string> {
  const row = await tx.hrPositionAssignment.create({
    data: {
      tenantId: actor.tenantId,
      employeeId: assignment.employeeId,
      positionId: assignment.positionId,
      kind: assignment.kind,
      startsOn: fromCalendarDate(assignment.startsOn),
      reason: assignment.reason,
    },
  });
  await auditPosition(tx, actor, 'hr.position.assign', assignment.employeeId, {
    assignment_id: row.id,
    position_id: assignment.positionId,
    kind: assignment.kind,
    starts_on: assignment.startsOn,
  });
  return row.id;
}

/** Auditoría de los cambios de cargo, sobre la ficha del colaborador. */
export async function auditPosition(
  tx: TenantTransaction,
  actor: PositionActor,
  action: string,
  employeeId: string,
  changes: Prisma.InputJsonObject,
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: actor.tenantId,
    occurredAt: actor.at,
    actor: actor.userId === null ? { kind: 'system' } : { kind: 'user', id: actor.userId },
    action,
    entityType: 'hr_employee',
    entityId: employeeId,
    result: 'success',
    changes,
    meta: actor.meta,
  });
}

/** Copia el cargo principal en la cuenta, si la ficha ya tiene cuenta. */
export async function syncAccountPosition(
  tx: TenantTransaction,
  actor: PositionActor,
  employee: { readonly userId: string | null },
  positionId: string,
): Promise<void> {
  if (employee.userId === null) return;
  await setManagedPosition(tx, {
    tenantId: actor.tenantId,
    actorId: actor.userId,
    at: actor.at,
    meta: actor.meta,
    userId: employee.userId,
    positionId,
  });
}

/** El cargo principal inicial de una ficha nueva (registro o vinculación por selección). */
export async function openFirstPrimary(
  tx: TenantTransaction,
  actor: PositionActor,
  employee: {
    readonly id: string;
    readonly userId: string | null;
    readonly positionId: string;
    readonly hireDate: string;
  },
  reason: string,
): Promise<void> {
  await createAssignment(tx, actor, {
    employeeId: employee.id,
    positionId: employee.positionId,
    kind: 'primary',
    startsOn: employee.hireDate,
    reason,
  });
  await syncAccountPosition(tx, actor, employee, employee.positionId);
}

/** Al retiro: los cargos vigentes terminan el último día y Usuarios vuelve a mandar en la cuenta. */
export async function closeAssignmentsOnTermination(
  tx: TenantTransaction,
  actor: PositionActor,
  employee: { readonly id: string; readonly userId: string | null },
  lastDay: string,
): Promise<void> {
  // Un cargo que empezó después del último día termina el mismo día en que empezó.
  await tx.$executeRaw`
    UPDATE hr_position_assignments
       SET ends_on = GREATEST(starts_on, ${lastDay}::date), end_reason = 'Retiro'
     WHERE employee_id = ${employee.id}::uuid AND ends_on IS NULL AND deleted_at IS NULL`;
  if (employee.userId === null) return;
  await releaseManagedPosition(tx, {
    tenantId: actor.tenantId,
    actorId: actor.userId,
    at: actor.at,
    meta: actor.meta,
    userId: employee.userId,
  });
}
