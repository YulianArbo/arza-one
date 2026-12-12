import type { HrContractAmendment, Prisma } from '../../../generated/prisma/client.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { EmploymentSignatureSnapshot } from '../../contract/index.js';
import { bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { applyAmendment } from './amendment-effects.js';
import { amendmentSignature } from './amendment-records.js';

// Trabajo de las prórrogas y otrosíes en el worker (B51, E4.2). Cada minuto, en cada empresa con
// modificaciones abiertas: la que todos firmaron (con su PDF sellado) queda firmada; la rechazada,
// vencida o anulada en Contratos se cierra; y la firmada se aplica cuando llega su fecha, que es la
// de efecto o la de la firma, la que sea posterior (decisión 28). Repetirlo no cambia nada.

export interface AmendmentWorkDependencies {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
}

export interface AmendmentWorkResult {
  readonly signed: number;
  readonly closed: number;
  readonly applied: number;
}

type Step = keyof AmendmentWorkResult | null;

const CLOSED_REASONS = {
  rejected: 'Una de las partes rechazó la firma.',
  expired: 'Venció el plazo para firmar.',
  cancelled: 'Se anuló la firma.',
} as const;

type ClosedStatus = keyof typeof CLOSED_REASONS;

function closedStatus(status: string): ClosedStatus | null {
  return status === 'rejected' || status === 'expired' || status === 'cancelled' ? status : null;
}

async function audit(
  tx: TenantTransaction,
  at: Date,
  row: HrContractAmendment,
  action: string,
  changes: Prisma.InputJsonObject,
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: row.tenantId,
    occurredAt: at,
    actor: { kind: 'system' },
    action,
    entityType: 'hr_contract_amendment',
    entityId: row.id,
    result: 'success',
    changes,
    meta: null,
  });
}

async function moveTo(
  tx: TenantTransaction,
  row: HrContractAmendment,
  data: Prisma.HrContractAmendmentUpdateManyMutationInput & { readonly status: string },
): Promise<HrContractAmendment | null> {
  const { count } = await tx.hrContractAmendment.updateMany({
    where: { id: row.id, version: row.version, status: row.status },
    data,
  });
  if (count !== 1) return null;
  return tx.hrContractAmendment.findFirstOrThrow({ where: { id: row.id } });
}

/** Firmada por todos: queda firmada cuando su PDF sellado está listo. */
async function markSigned(
  tx: TenantTransaction,
  at: Date,
  row: HrContractAmendment,
  signature: EmploymentSignatureSnapshot,
): Promise<{ step: Step; row: HrContractAmendment }> {
  const { signedFileId, completedAt } = signature;
  if (signature.sealStatus !== 'ready' || signedFileId === null || completedAt === null) {
    return { step: null, row };
  }
  const signedOn = bogotaToday(completedAt);
  const next = await moveTo(tx, row, {
    status: 'signed',
    signedFileId,
    signedOn: fromCalendarDate(signedOn),
  });
  if (next === null) return { step: null, row };
  await audit(tx, at, row, 'hr.contract.amendment_signed', {
    status: 'signed',
    signed_on: signedOn,
  });
  return { step: 'signed', row: next };
}

/** Cómo terminó la firma: firmada con su PDF sellado, cerrada, o null si sigue esperando. */
async function followSignature(
  tx: TenantTransaction,
  at: Date,
  row: HrContractAmendment,
): Promise<{ step: Step; row: HrContractAmendment }> {
  const signature = await amendmentSignature(tx, row);
  if (signature === null) return { step: null, row };
  if (signature.status === 'completed') return markSigned(tx, at, row, signature);
  const status = closedStatus(signature.status);
  if (status === null) return { step: null, row };
  const reason = signature.closedReason ?? CLOSED_REASONS[status];
  if ((await moveTo(tx, row, { status, closedReason: reason })) === null)
    return { step: null, row };
  await audit(tx, at, row, 'hr.contract.amendment_close', { status, reason });
  return { step: 'closed', row };
}

/** La fecha en que rige: la de efecto o la de la firma, la que sea posterior (decisión 28). */
function applicationDate(
  row: Pick<HrContractAmendment, 'effectiveOn' | 'signedOn'>,
): string | null {
  if (row.signedOn === null) return null;
  const signed = toCalendarDate(row.signedOn);
  const effective = row.effectiveOn === null ? signed : toCalendarDate(row.effectiveOn);
  return effective > signed ? effective : signed;
}

async function applyWhenDue(
  tx: TenantTransaction,
  at: Date,
  row: HrContractAmendment,
): Promise<Step> {
  const on = applicationDate(row);
  if (on === null || on > bogotaToday(at)) return null;
  const previous = await applyAmendment(tx, at, row, on);
  if (previous === null) {
    const reason = 'El colaborador ya no está vinculado; no se aplicó el cambio.';
    if ((await moveTo(tx, row, { status: 'cancelled', closedReason: reason })) === null)
      return null;
    await audit(tx, at, row, 'hr.contract.amendment_close', { status: 'cancelled', reason });
    return 'closed';
  }
  if ((await moveTo(tx, row, { status: 'applied', appliedAt: at, ...previous })) === null)
    return null;
  await audit(tx, at, row, 'hr.contract.amendment_apply', { status: 'applied', applied_on: on });
  return 'applied';
}

async function followOne(
  deps: AmendmentWorkDependencies,
  tenantId: string,
  id: string,
): Promise<Step[]> {
  return deps.database.withTenant({ tenantId, userId: null }, async (tx) => {
    const at = deps.clock.now();
    const found = await tx.hrContractAmendment.findFirst({ where: { id, deletedAt: null } });
    if (found === null) return [];
    if (found.status === 'signed') return [await applyWhenDue(tx, at, found)];
    if (found.status !== 'in_signature') return [];
    const { step, row } = await followSignature(tx, at, found);
    return step === 'signed' ? [step, await applyWhenDue(tx, at, row)] : [step];
  });
}

async function tenantsWithAmendments(deps: AmendmentWorkDependencies): Promise<string[]> {
  const rows = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ id: string }[]>`SELECT hr_tenants_with_open_amendments() AS id`,
  );
  return rows.map((row) => row.id);
}

/** Modificaciones abiertas de todas las empresas; cada una en su propia transacción. */
export async function followAmendments(
  deps: AmendmentWorkDependencies,
): Promise<AmendmentWorkResult> {
  const totals = { signed: 0, closed: 0, applied: 0 };
  for (const tenantId of await tenantsWithAmendments(deps)) {
    const open = await deps.database.withTenant({ tenantId, userId: null }, (tx) =>
      tx.hrContractAmendment.findMany({
        where: { status: { in: ['in_signature', 'signed'] }, deletedAt: null },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: 50,
      }),
    );
    for (const { id } of open) {
      const steps = await followOne(deps, tenantId, id);
      steps.forEach((step) => {
        if (step !== null) totals[step] += 1;
      });
    }
  }
  return totals;
}
