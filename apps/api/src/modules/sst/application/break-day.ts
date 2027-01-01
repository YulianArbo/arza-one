import type { BreakMaterial, MyBreaks } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, fromCalendarDate, workCalendarBetween } from '../../core/index.js';
import { sstAbsencesBetween } from '../../hr/index.js';
import { isExpired } from '../domain/break-clock.js';
import { pausesProgrammedOn, programOn } from '../domain/break-compliance.js';
import { materialViews, ownBreakView, programRows, programView } from './break-views.js';

// El día de pausas activas de una persona (B53): cuántas le tocan, cuántas lleva, la que está en
// curso, la rutina que SST le asignó y su registro reciente.

const HISTORY = 60;

/** La rutina asignada por SST, si sigue publicada. */
async function assignedRoutine(
  tx: TenantTransaction,
  employeeId: string,
): Promise<BreakMaterial | null> {
  const adjustment = await tx.sstBreakAdjustment.findFirst({
    where: { employeeId, deletedAt: null, material: { status: 'published', deletedAt: null } },
    include: { material: true },
  });
  const material = adjustment?.material ?? null;
  return material === null ? null : ((await materialViews(tx, [material]))[0] ?? null);
}

interface OwnDay {
  readonly hasProgram: boolean;
  readonly absent: boolean;
  readonly programmed: number;
}

function stateOf(day: OwnDay): MyBreaks['state'] {
  if (!day.hasProgram) return 'no_program';
  if (day.absent) return 'absent';
  return day.programmed === 0 ? 'not_programmed' : 'programmed';
}

export async function myBreaksToday(
  tx: TenantTransaction,
  employeeId: string,
  now: Date,
): Promise<MyBreaks> {
  const date = bogotaToday(now);
  const programs = await programRows(tx);
  const program = programOn(programs, date);
  const absent = (await sstAbsencesBetween(tx, date, date)).get(employeeId)?.has(date) ?? false;
  const calendar = await workCalendarBetween(tx, date, date);
  const programmed = absent ? 0 : pausesProgrammedOn(programs, calendar, date);
  const history = await tx.sstBreak.findMany({
    where: { employeeId, status: { in: ['done', 'voided'] }, deletedAt: null },
    orderBy: [{ startedAt: 'desc' }, { id: 'asc' }],
    take: HISTORY,
  });
  const open = await tx.sstBreak.findFirst({ where: { employeeId, status: 'open' } });
  const counted = await tx.sstBreak.count({
    where: { employeeId, onDate: fromCalendarDate(date), status: 'done', counts: true },
  });
  return {
    now: now.toISOString(),
    date,
    state: stateOf({ hasProgram: program !== null, absent, programmed }),
    program: program === null ? null : programView(program, programs),
    programmed,
    counted,
    next_time: counted < programmed ? (program?.suggestedTimes[counted] ?? null) : null,
    open: open === null || isExpired(open, now) ? null : ownBreakView(open),
    routine: await assignedRoutine(tx, employeeId),
    history: history.map(ownBreakView),
  };
}
