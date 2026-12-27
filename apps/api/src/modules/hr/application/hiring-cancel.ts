import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { cancelEmploymentSignature } from '../../contract/index.js';
import { recordNotFound, statusInvalid, type HiringActor } from './hiring-errors.js';

async function auditCancellation(
  tx: TenantTransaction,
  actor: HiringActor,
  employeeId: string,
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: actor.tenantId,
    occurredAt: actor.at,
    actor: { kind: 'user', id: actor.userId },
    action: 'hr.hiring.cancel',
    entityType: 'hr_employee',
    entityId: employeeId,
    result: 'success',
    changes: { status: 'cancelled' },
    meta: actor.meta,
  });
}

/** Cancela la vinculación pendiente y su contrato, en preparación o en firma, dejando auditoría. */
export async function cancelPendingHiring(
  tx: TenantTransaction,
  actor: HiringActor,
  target: { readonly id: string; readonly version: number },
  reason: string,
): Promise<void> {
  const { tenantId } = actor;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`hr.activate:${tenantId}:${target.id}`}, 0))`;
  const employee = await tx.hrEmployee.findFirst({
    where: { id: target.id, tenantId, deletedAt: null },
  });
  if (employee === null) throw recordNotFound();
  if (employee.version !== target.version) throw versionConflict();
  if (employee.status !== 'pending') throw statusInvalid('La vinculación ya se resolvió.');
  const contract = await tx.hrContract.findFirst({
    where: {
      tenantId,
      employeeId: employee.id,
      status: { in: ['preparing', 'in_signature'] },
      deletedAt: null,
    },
  });
  if (contract === null) throw statusInvalid('El contrato laboral no está en firma.');
  const { envelopeId } = contract;
  // El contrato en preparación todavía no salió a firma: no hay proceso que anular.
  if (envelopeId !== null) {
    await cancelEmploymentSignature(tx, actor, { contractId: contract.id, envelopeId, reason });
  }
  await tx.hrContract.update({
    where: { id: contract.id },
    data: { status: 'cancelled', closedReason: reason },
  });
  await tx.hrEmployee.update({
    where: { id: employee.id },
    data: { status: 'cancelled', closedReason: reason },
  });
  await auditCancellation(tx, actor, employee.id);
}
