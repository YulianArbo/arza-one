import { Inject, Injectable } from '@nestjs/common';
import type {
  TaxGroup,
  TaxParameterHistoryResponse,
  TaxParameterSummary,
  TaxParameterVersion,
  TaxUnit,
} from '@arza/contracts';

import type { FinTaxParameter } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, currentAndScheduled, toCalendarDate } from '../../core/index.js';
import { peopleById } from '../../iam/index.js';
import { taxParameterUnknown } from './fin-messages.js';

// Parámetros tributarios y laborales vigentes (numeral 12.4; B23 y B52). Aquí se consultan; los
// cambios están en tax-parameter-changes.ts. Solo un valor autorizado rige. Las cotizaciones leen
// la tarifa vigente con taxRatesOn, que entrega únicamente el grupo del IVA: un salario o una
// retención nunca puede aparecer como impuesto de una cotización.

export interface Dated {
  readonly row: FinTaxParameter;
  readonly validFrom: string;
  readonly validTo: string | null;
}

function dated(row: FinTaxParameter): Dated {
  return {
    row,
    validFrom: toCalendarDate(row.validFrom),
    validTo: row.validTo === null ? null : toCalendarDate(row.validTo),
  };
}

/** Valores de cada clave, del más reciente al más antiguo, en cualquier estado. */
export async function versionsByKey(
  tx: TenantTransaction,
  where: { readonly key?: string; readonly groupKey?: TaxGroup } = {},
): Promise<Map<string, Dated[]>> {
  const rows = await tx.finTaxParameter.findMany({
    where: { ...where, deletedAt: null },
    orderBy: [{ key: 'asc' }, { validFrom: 'desc' }, { createdAt: 'desc' }],
  });
  const byKey = new Map<string, Dated[]>();
  for (const row of rows) byKey.set(row.key, [...(byKey.get(row.key) ?? []), dated(row)]);
  return byKey;
}

export function approvedOf(versions: readonly Dated[]): Dated[] {
  return versions.filter(({ row }) => row.status === 'approved');
}

/** El valor como texto, con dos decimales o los que tenga: «19.00», «0.522». */
export function rateText(row: FinTaxParameter): string {
  return row.rate.toFixed(Math.max(2, row.rate.decimalPlaces()));
}

/** Quien cargó el valor. Las tarifas anteriores a B52 solo tienen el autor de la fila. */
export function proposerOf(row: FinTaxParameter): string | null {
  return row.proposedBy ?? row.createdBy;
}

async function viewOf(tx: TenantTransaction, viewerId: string, versions: readonly Dated[]) {
  const ids = versions.flatMap(({ row }) => [proposerOf(row), row.decidedBy]);
  const people = await peopleById(tx, [...new Set(ids.filter((id) => id !== null))]);
  const personOf = (id: string | null): { id: string; name: string } | null => {
    const person = id === null ? undefined : people.get(id);
    return person === undefined
      ? null
      : { id: person.id, name: person.displayName ?? person.email };
  };
  return ({ row, validFrom, validTo }: Dated): TaxParameterVersion => ({
    id: row.id,
    rate: rateText(row),
    valid_from: validFrom,
    valid_to: validTo,
    legal_basis: row.legalBasis,
    status: row.status as TaxParameterVersion['status'],
    tentative: row.tentative,
    created_at: row.createdAt.toISOString(),
    created_by: personOf(proposerOf(row)),
    mine: proposerOf(row) === viewerId,
    decided_at: row.decidedAt?.toISOString() ?? null,
    decided_by: personOf(row.decidedBy),
    decision_note: row.decisionNote,
    version: row.version,
  });
}

/** Tarifa vigente de un impuesto en una fecha: su nombre y la tarifa con dos decimales. */
export interface TaxRate {
  readonly key: string;
  readonly label: string;
  readonly rate: string;
}

/** Los impuestos de venta (IVA) con tarifa vigente en la fecha. Los demás módulos usan este. */
export async function taxRatesOn(
  tx: TenantTransaction,
  date: string,
): Promise<Map<string, TaxRate>> {
  const rates = new Map<string, TaxRate>();
  for (const [key, versions] of await versionsByKey(tx, { groupKey: 'vat' })) {
    const { current } = currentAndScheduled(approvedOf(versions), date);
    if (current !== null) {
      rates.set(key, { key, label: current.row.label, rate: rateText(current.row) });
    }
  }
  return rates;
}

/** Nombre de cada impuesto de venta, aunque hoy no tenga tarifa vigente. */
export async function taxLabels(tx: TenantTransaction): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  for (const [key, versions] of await versionsByKey(tx, { groupKey: 'vat' })) {
    const latest = versions[0];
    if (latest !== undefined) labels.set(key, latest.row.label);
  }
  return labels;
}

@Injectable()
export class TaxParametersUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<TaxParameterSummary[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const byKey = await versionsByKey(tx);
      const view = await viewOf(tx, principal.userId, [...byKey.values()].flat());
      return [...byKey.values()].flatMap((versions) => {
        const latest = versions[0]?.row;
        if (latest === undefined) return [];
        const { current, scheduled } = currentAndScheduled(approvedOf(versions), today);
        const pending = versions.filter(({ row }) => row.status === 'proposed').reverse();
        return [
          {
            key: latest.key,
            label: latest.label,
            group: latest.groupKey as TaxGroup,
            unit: latest.unit as TaxUnit,
            annual: latest.annual,
            current: current === null ? null : view(current),
            scheduled: scheduled === null ? null : view(scheduled),
            pending: pending.map(view),
          },
        ];
      });
    });
  }

  async history(principal: Principal, key: string): Promise<TaxParameterHistoryResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const versions = (await versionsByKey(tx, { key })).get(key);
      if (versions === undefined) throw taxParameterUnknown();
      const view = await viewOf(tx, principal.userId, versions);
      return { key, label: versions[0]?.row.label ?? key, data: versions.map(view) };
    });
  }
}
