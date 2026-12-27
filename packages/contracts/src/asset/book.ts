import { moneyToCents } from '../purchase/tiers.js';

// Libro de activos (B34, RE-ADM-003): la depreciación informativa en línea recta.

/** Meses completos entre dos fechas AAAA-MM-DD; cero si la segunda es anterior. */
export function fullMonthsBetween(from: string, to: string): number {
  const [fromYear = 0, fromMonth = 0, fromDay = 0] = from.split('-').map(Number);
  const [toYear = 0, toMonth = 0, toDay = 0] = to.split('-').map(Number);
  const months = (toYear - fromYear) * 12 + (toMonth - fromMonth) - (toDay < fromDay ? 1 : 0);
  return Math.max(0, months);
}

function centsToMoney(cents: bigint): string {
  return `${String(cents / 100n)}.${String(cents % 100n).padStart(2, '0')}`;
}

export interface Depreciation {
  readonly accumulated: string;
  readonly bookValue: string;
}

/**
 * Depreciación en línea recta a una fecha: el costo repartido por igual en los meses de vida
 * útil, contando meses completos desde la compra y sin pasar del costo.
 */
export function straightLineDepreciation(
  asset: {
    readonly cost: string;
    readonly purchaseDate: string;
    readonly usefulLifeMonths: number;
  },
  asOf: string,
): Depreciation {
  const cost = moneyToCents(asset.cost);
  const months = Math.min(fullMonthsBetween(asset.purchaseDate, asOf), asset.usefulLifeMonths);
  const accumulated = (cost * BigInt(months)) / BigInt(asset.usefulLifeMonths);
  return { accumulated: centsToMoney(accumulated), bookValue: centsToMoney(cost - accumulated) };
}
