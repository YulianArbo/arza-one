import { AI_LOG_RETENTION_YEARS } from '@arza/contracts';

import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';

// Retención del registro de usos del asistente (RE-PLT-008): se borra a los tres años. Borra la
// función de la base, porque la aplicación no tiene DELETE; en cada empresa queda el evento de
// auditoría con cuántos se borraron. Repetirlo el mismo día no cambia nada.

export interface AiRetentionDependencies {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
}

async function purgeIn(tx: TenantTransaction, tenantId: string, at: Date, cutoff: Date) {
  // La función devuelve una sola fila; sumar evita suponer que llegó.
  const rows = await tx.$queryRaw<{ removed: number }[]>`
    SELECT ai_purge_requests(${cutoff}::timestamptz) AS removed
  `;
  const removed = rows.reduce((n, row) => n + row.removed, 0);
  if (removed > 0) {
    await recordAuditEvent(tx, {
      tenantId,
      occurredAt: at,
      actor: { kind: 'system' },
      action: 'ai.request_log.purge',
      entityType: 'ai_request',
      entityId: tenantId,
      result: 'success',
      changes: { removed, before: cutoff.toISOString() },
      meta: null,
    });
  }
  return removed;
}

/** Borra en cada empresa los usos del asistente de más de tres años; devuelve cuántos. */
export async function purgeExpiredAiRequests(deps: AiRetentionDependencies): Promise<number> {
  const at = deps.clock.now();
  const cutoff = new Date(at);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - AI_LOG_RETENTION_YEARS);
  const tenants = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ id: string }[]>`
      SELECT ai_tenants_with_expired_requests(${cutoff}::timestamptz) AS id
    `,
  );
  let total = 0;
  for (const { id } of tenants) {
    total += await deps.database.withTenant({ tenantId: id, userId: null }, (tx) =>
      purgeIn(tx, id, at, cutoff),
    );
  }
  return total;
}
