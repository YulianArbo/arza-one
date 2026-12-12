import type { HrDisciplinaryCase } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, businessDeadline, toCalendarDate } from '../../core/index.js';
import { hrInvalid } from './hr-support.js';

// Reglas de las sanciones disciplinarias que comparten la decisión y la respuesta a la
// impugnación (B51, decisiones 52 y 55): el término para impugnar y el tope de la suspensión del
// artículo 112 del Código Sustantivo del Trabajo.

export const SANCTIONS = new Set(['warning', 'suspension', 'dismissal']);
/** Días hábiles para impugnar la decisión (decisión 55). */
export const APPEAL_DAYS = 5;
const FIRST_SUSPENSION_MAX = 8;

/** De la más leve a la más grave: la respuesta a la impugnación nunca sube en esta escala. */
export const SANCTION_WEIGHT: Readonly<Record<string, number>> = {
  archive: 0,
  warning: 1,
  suspension: 2,
  dismissal: 3,
};

/** Último día para impugnar: el quinto día hábil después de la decisión, si tiene sanción. */
export async function appealDeadline(
  tx: TenantTransaction,
  row: Pick<HrDisciplinaryCase, 'status' | 'decision' | 'decidedOn'>,
): Promise<string | null> {
  if (row.status !== 'decided' || row.decidedOn === null) return null;
  if (row.decision === null || !SANCTIONS.has(row.decision)) return null;
  return businessDeadline(tx, toCalendarDate(row.decidedOn), APPEAL_DAYS);
}

/**
 * ¿El colaborador tiene una sanción anterior en firme? Lo está cuando pasó el término para
 * impugnarla sin que la impugnara, o cuando se resolvió su impugnación sin revocarla. Una sanción
 * impugnada y sin resolver, o que aún se puede impugnar, no cuenta para el tope de la suspensión.
 */
/** Lo que estas reglas leen del paso en curso: la transacción, el caso y la fecha. */
interface SanctionContext {
  readonly tx: TenantTransaction;
  readonly actor: { readonly at: Date };
  readonly row: Pick<HrDisciplinaryCase, 'id' | 'employeeId'>;
}

async function hasFirmSanction(ctx: SanctionContext): Promise<boolean> {
  const rows = await ctx.tx.hrDisciplinaryCase.findMany({
    where: {
      employeeId: ctx.row.employeeId,
      id: { not: ctx.row.id },
      status: 'decided',
      decision: { in: [...SANCTIONS] },
      appealStatus: { not: 'pending' },
      deletedAt: null,
    },
    select: { status: true, decision: true, decidedOn: true, appealStatus: true },
  });
  const today = bogotaToday(ctx.actor.at);
  for (const row of rows) {
    if (row.appealStatus === 'resolved') return true;
    const deadline = await appealDeadline(ctx.tx, row);
    if (deadline !== null && deadline < today) return true;
  }
  return false;
}

/** Art. 112 del CST: más de 8 días solo si el colaborador tiene una sanción anterior en firme. */
export async function assertSuspensionLength(ctx: SanctionContext, days: number): Promise<void> {
  if (days <= FIRST_SUSPENSION_MAX) return;
  if (await hasFirmSanction(ctx)) return;
  throw hrInvalid(
    'Es la primera sanción del colaborador: la suspensión no puede pasar de 8 días (art. 112 del CST).',
  );
}
