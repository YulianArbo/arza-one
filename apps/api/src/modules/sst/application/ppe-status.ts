import { PPE_CATALOG, type PpeStatus } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { catalogLabels, toCalendarDate } from '../../core/index.js';
import { sstScopeOfEmployee } from '../../hr/index.js';
import { mergeNeeds, standingOf } from '../domain/ppe-status.js';

// El EPP que necesita un colaborador por sus cargos vigentes, con su estado (B51, E7, decisión 60).
// Los cargos los da Talento Humano por su interfaz; SST no lee sus tablas (decisión 63).

/** Fecha de la última entrega de cada elemento al colaborador. */
async function lastDeliveries(
  tx: TenantTransaction,
  employeeId: string,
  items: readonly string[],
): Promise<Map<string, string>> {
  const groups = await tx.sstPpeDelivery.groupBy({
    by: ['item'],
    where: { employeeId, item: { in: [...items] }, deletedAt: null },
    _max: { deliveredOn: true },
  });
  return new Map(
    groups.flatMap(({ item, _max }) =>
      _max.deliveredOn === null ? [] : [[item, toCalendarDate(_max.deliveredOn)] as const],
    ),
  );
}

export async function ppeStatusFor(
  tx: TenantTransaction,
  employeeId: string,
  today: string,
): Promise<PpeStatus[]> {
  const scope = await sstScopeOfEmployee(tx, employeeId);
  if (scope === null || scope.positionIds.length === 0) return [];
  const rows = await tx.sstPositionPpe.findMany({
    where: { positionId: { in: [...scope.positionIds] }, deletedAt: null },
    orderBy: { item: 'asc' },
  });
  const needs = mergeNeeds(rows);
  const delivered = await lastDeliveries(
    tx,
    employeeId,
    needs.map(({ item }) => item),
  );
  const labels = await catalogLabels(tx, PPE_CATALOG);
  return needs.map((need) => {
    const standing = standingOf(need, delivered.get(need.item) ?? null, today);
    return {
      item: need.item,
      item_label: labels.get(need.item) ?? need.item,
      quantity: need.quantity,
      renewal_months: need.renewalMonths,
      last_delivered_on: standing.lastDeliveredOn,
      renew_on: standing.renewOn,
      state: standing.state,
    };
  });
}
