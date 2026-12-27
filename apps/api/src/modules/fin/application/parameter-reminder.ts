import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import { bogotaToday } from '../../core/index.js';
import { activeUsersWithRoles } from '../../iam/index.js';
import { annualStart } from '../domain/annual-parameters.js';
import { approvedOf, versionsByKey } from './tax-parameters.js';

// Recordatorio de los parámetros tributarios y laborales (B52, etapa 5), cada lunes: Finanzas y el
// Contador reciben un aviso mientras haya valores por autorizar y, del 15 de diciembre al 31 de
// enero, mientras falte autorizar los que cambian el 1 de enero (salario mínimo, auxilio, UVT).

interface ReminderDeps {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
}

async function dueTenants(
  database: ReminderDeps['database'],
  annualFrom: string | null,
): Promise<string[]> {
  const rows = await database.withoutTenant(
    (tx) => tx.$queryRaw<{ tenant_id: string }[]>`
    SELECT fin_tenants_with_parameter_work(${annualFrom}::date)::text AS tenant_id
  `,
  );
  return rows.map((row) => row.tenant_id);
}

async function remindTenant(
  deps: ReminderDeps,
  scope: { readonly tenantId: string; readonly at: Date; readonly annualFrom: string | null },
): Promise<void> {
  const { tenantId, at, annualFrom } = scope;
  await deps.database.withTenant({ tenantId, userId: null }, async (tx) => {
    const all = [...(await versionsByKey(tx)).values()];
    const pending = all.flat().filter(({ row }) => row.status === 'proposed').length;
    const missing = all.filter(
      (versions) =>
        annualFrom !== null &&
        versions[0]?.row.annual === true &&
        !approvedOf(versions).some((version) => version.validFrom >= annualFrom),
    ).length;
    const recipients = await activeUsersWithRoles(tx, ['CONTADOR', 'ADMIN_FINANCIERO'], at);
    if (pending + missing === 0 || recipients.length === 0) return;
    const year = Number((annualFrom ?? bogotaToday(at)).slice(0, 4));
    const counts = { pending, missing, year };
    await addOutboxEvent(tx, {
      tenantId,
      eventType: 'fin.parameters.pending',
      actorId: null,
      occurredAt: at,
      payload: { ...counts, recipients },
    });
    await recordAuditEvent(tx, {
      tenantId,
      occurredAt: at,
      actor: { kind: 'system' },
      action: 'finance.tax_parameter.remind',
      entityType: 'fin_tax_parameter',
      entityId: null,
      result: 'success',
      changes: counts,
      meta: null,
    });
  });
}

/** Recorre las empresas con algo pendiente; cada una en su propia transacción. */
export async function remindTaxParameters(deps: ReminderDeps): Promise<void> {
  const at = deps.clock.now();
  const annualFrom = annualStart(bogotaToday(at));
  for (const tenantId of await dueTenants(deps.database, annualFrom)) {
    await remindTenant(deps, { tenantId, at, annualFrom });
  }
}
