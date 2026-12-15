import { ACCESS_LOG_RETENTION_YEARS } from '@arza/contracts';

import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';

// Retención de los registros de acceso (RE-PLT-006): las sesiones vencidas y los intentos de
// ingreso se borran a los dos años. Borran las funciones de la base, porque la aplicación no tiene
// DELETE; en cada empresa queda el evento de auditoría con cuántos se borraron. Repetirlo el mismo
// día no cambia nada.

export interface AccessRetentionDependencies {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
}

export interface AccessRetentionResult {
  readonly sessions: number;
  readonly attempts: number;
}

const NOTHING: AccessRetentionResult = { sessions: 0, attempts: 0 };

function add(a: AccessRetentionResult, b: AccessRetentionResult): AccessRetentionResult {
  return { sessions: a.sessions + b.sessions, attempts: a.attempts + b.attempts };
}

function retentionCutoff(at: Date): Date {
  const cutoff = new Date(at);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - ACCESS_LOG_RETENTION_YEARS);
  return cutoff;
}

async function purgeIn(
  tx: TenantTransaction,
  tenantId: string,
  at: Date,
  cutoff: Date,
): Promise<AccessRetentionResult> {
  // La función devuelve una sola fila; sumar evita suponer que llegó.
  const rows = await tx.$queryRaw<AccessRetentionResult[]>`
    SELECT sessions, attempts FROM iam_purge_access_logs(${cutoff}::timestamptz)
  `;
  const removed = rows.reduce(add, NOTHING);
  if (removed.sessions + removed.attempts > 0) {
    await recordAuditEvent(tx, {
      tenantId,
      occurredAt: at,
      actor: { kind: 'system' },
      action: 'iam.access_log.purge',
      entityType: 'iam_access_log',
      entityId: tenantId,
      result: 'success',
      changes: { ...removed, before: cutoff.toISOString() },
      meta: null,
    });
  }
  return removed;
}

/** Borra en cada empresa lo vencido y, aparte, los intentos con correos de ninguna empresa. */
export async function purgeExpiredAccessLogs(
  deps: AccessRetentionDependencies,
): Promise<AccessRetentionResult> {
  const at = deps.clock.now();
  const cutoff = retentionCutoff(at);
  const tenants = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ id: string }[]>`
      SELECT iam_tenants_with_expired_access_logs(${cutoff}::timestamptz) AS id
    `,
  );
  let total = NOTHING;
  for (const { id } of tenants) {
    const removed = await deps.database.withTenant({ tenantId: id, userId: null }, (tx) =>
      purgeIn(tx, id, at, cutoff),
    );
    total = add(total, removed);
  }
  const anonymous = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ removed: number }[]>`
      SELECT iam_purge_anonymous_login_attempts(${cutoff}::timestamptz) AS removed
    `,
  );
  const withoutTenant = anonymous.reduce((n, row) => n + row.removed, 0);
  return { sessions: total.sessions, attempts: total.attempts + withoutTenant };
}
