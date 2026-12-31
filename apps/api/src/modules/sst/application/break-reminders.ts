import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  bogotaToday,
  fromCalendarDate,
  nextBusinessMoment,
  workCalendarBetween,
} from '../../core/index.js';
import { sstAbsencesBetween, sstRosterBetween } from '../../hr/index.js';
import { isExpired } from '../domain/break-clock.js';
import { pausesProgrammedOn, programOn } from '../domain/break-compliance.js';
import { programRows, type ProgramRow } from './break-views.js';
import { auditAlert, type DailyWorkDeps, type Scope } from './daily-work.js';
import { emitSst } from './sst-support.js';

// Recordatorio de la pausa activa (B53): corre cada minuto y avisa una sola vez por cada hora
// sugerida, dentro de la jornada, a quien trabaja hoy y aún no ha hecho esa pausa. Si el worker
// estuvo detenido y ya pasó la hora, no avisa tarde.

const GRACE_MS = 10 * 60 * 1000;

interface Slot {
  /** Qué pausa del día es: 0 es la primera. */
  readonly index: number;
  readonly at: Date;
}

/** La última hora sugerida que ya llegó, si fue hace poco. */
function dueSlot(program: ProgramRow, { today, at }: Scope): Slot | null {
  const slots = program.suggestedTimes.map((time, index) => ({
    index,
    at: new Date(`${today}T${time}:00-05:00`),
  }));
  const slot = slots.filter((item) => item.at <= at).at(-1);
  return slot !== undefined && at.getTime() - slot.at.getTime() < GRACE_MS ? slot : null;
}

/** Quienes trabajan hoy, tienen cuenta, no están en una pausa y no han hecho la de esa hora. */
async function pendingUsers(tx: TenantTransaction, scope: Scope, index: number) {
  const { today, at } = scope;
  const absences = await sstAbsencesBetween(tx, today, today);
  const breaks = await tx.sstBreak.findMany({
    where: { onDate: fromCalendarDate(today), deletedAt: null },
    select: { employeeId: true, status: true, counts: true, startedAt: true },
  });
  return (await sstRosterBetween(tx, today, today)).flatMap(({ id, userId }) => {
    const own = breaks.filter(({ employeeId }) => employeeId === id);
    const running = own.some((item) => item.status === 'open' && !isExpired(item, at));
    const counted = own.filter((item) => item.status === 'done' && item.counts).length;
    const absent = absences.get(id)?.has(today) ?? false;
    return userId === null || absent || running || counted > index ? [] : [userId];
  });
}

async function remindTenant(tx: TenantTransaction, scope: Scope): Promise<number> {
  const { tenantId, today, at } = scope;
  const programs = await programRows(tx);
  const program = programOn(programs, today);
  if (program?.reminder !== true) return 0;
  const slot = dueSlot(program, scope);
  if (slot === null || (await nextBusinessMoment(tx, at)) > at) return 0;
  const calendar = await workCalendarBetween(tx, today, today);
  if (pausesProgrammedOn(programs, calendar, today) === 0) return 0;
  const claimed = await tx.sstBreakProgram.updateMany({
    where: { id: program.id, OR: [{ remindedAt: null }, { remindedAt: { lt: slot.at } }] },
    data: { remindedAt: slot.at },
  });
  if (claimed.count === 0) return 0;
  await auditAlert(tx, scope, 'sst_break_program', program.id);
  const recipients = await pendingUsers(tx, scope, slot.index);
  if (recipients.length === 0) return 0;
  await emitSst(tx, { tenantId, userId: null, at }, 'sst.break.reminder', { recipients });
  return recipients.length;
}

/** Recorre las empresas con recordatorio; devuelve a cuántas personas se avisó. */
export async function remindBreaks({ database, clock }: DailyWorkDeps): Promise<number> {
  const at = clock.now();
  const today = bogotaToday(at);
  const tenants = await database.withoutTenant(
    (tx) => tx.$queryRaw<{ tenant_id: string }[]>`
    SELECT sst_tenants_with_break_reminders()::text AS tenant_id
  `,
  );
  let reminded = 0;
  for (const { tenant_id: tenantId } of tenants) {
    reminded += await database.withTenant({ tenantId, userId: null }, (tx) =>
      remindTenant(tx, { tenantId, today, at }),
    );
  }
  return reminded;
}
