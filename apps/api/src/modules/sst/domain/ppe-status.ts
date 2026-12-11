import type { PpeState } from '@arza/contracts';

// Estado del EPP que necesita un colaborador por sus cargos (B51, E7, decisión 60). Si dos cargos
// piden el mismo elemento, manda la mayor cantidad y la renovación más frecuente. El estado sale de
// la última entrega de ese elemento: sin entrega está pendiente; con renovación, toca renovar desde
// la fecha de la última entrega más los meses del periodo.

export interface PpeNeed {
  readonly item: string;
  readonly quantity: number;
  readonly renewalMonths: number | null;
}

export interface PpeStanding extends PpeNeed {
  readonly lastDeliveredOn: string | null;
  readonly renewOn: string | null;
  readonly state: PpeState;
}

/** La fecha más los meses; si el mes no tiene ese día, el último día del mes. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

function stricter(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

/** Une los elementos de varios cargos, uno por código. */
export function mergeNeeds(needs: readonly PpeNeed[]): PpeNeed[] {
  const byItem = new Map<string, PpeNeed>();
  for (const need of needs) {
    const seen = byItem.get(need.item);
    byItem.set(
      need.item,
      seen === undefined
        ? need
        : {
            item: need.item,
            quantity: Math.max(seen.quantity, need.quantity),
            renewalMonths: stricter(seen.renewalMonths, need.renewalMonths),
          },
    );
  }
  return [...byItem.values()];
}

/** Estado de un elemento según su última entrega y la fecha de hoy. */
export function standingOf(
  need: PpeNeed,
  lastDeliveredOn: string | null,
  today: string,
): PpeStanding {
  if (lastDeliveredOn === null) {
    return { ...need, lastDeliveredOn, renewOn: null, state: 'pending' };
  }
  const renewOn =
    need.renewalMonths === null ? null : addMonths(lastDeliveredOn, need.renewalMonths);
  const state = renewOn !== null && renewOn <= today ? 'renew' : 'delivered';
  return { ...need, lastDeliveredOn, renewOn, state };
}
