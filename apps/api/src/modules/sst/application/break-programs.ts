import { Inject, Injectable } from '@nestjs/common';
import type { BreakProgram, CreateBreakProgram } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate } from '../../core/index.js';
import { programRows, programView } from './break-views.js';
import { auditSst, lockKey, sstConflict, sstInvalid, type SstActor } from './sst-support.js';

// Programa de pausas activas (B53): cuántas, cuánto duran, a qué horas y qué días. El pasado no se
// reescribe: un cambio es una versión nueva que rige desde hoy o más adelante. Las versiones que
// aún no empezaban y quedan después de la nueva se retiran.

function dataOf(input: CreateBreakProgram) {
  return {
    validFrom: fromCalendarDate(input.valid_from),
    pausesPerDay: input.pauses_per_day,
    minMinutes: input.min_minutes,
    suggestedTimes: input.suggested_times,
    days: [...input.days].sort((a, b) => a - b),
    reminder: input.reminder,
  };
}

@Injectable()
export class BreakPrograms {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Todas las versiones, de la más reciente a la más antigua. */
  async list(principal: Principal): Promise<BreakProgram[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await programRows(tx);
      return rows.map((row) => programView(row, rows)).reverse();
    });
  }

  async create(
    principal: Principal,
    meta: RequestMeta,
    input: CreateBreakProgram,
  ): Promise<string> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    const today = bogotaToday(actor.at);
    if (input.valid_from < today) throw sstInvalid('El programa rige desde hoy o más adelante.');
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `sst.break_program:${actor.tenantId}`);
      const rows = await programRows(tx);
      if (rows.some(({ validFrom }) => validFrom === today && validFrom === input.valid_from)) {
        throw sstConflict('Ya hay un programa que empezó hoy. Póngalo a regir desde mañana.');
      }
      const replaced = rows
        .filter(({ validFrom }) => validFrom > today && validFrom >= input.valid_from)
        .map(({ id }) => id);
      await tx.sstBreakProgram.updateMany({
        where: { id: { in: replaced } },
        data: { deletedAt: actor.at },
      });
      const row = await tx.sstBreakProgram.create({
        data: { ...dataOf(input), tenantId: actor.tenantId },
      });
      await auditSst(tx, actor, {
        action: 'sst.break_program.create',
        entityType: 'sst_break_program',
        entityId: row.id,
        changes: { ...input, replaced },
      });
      return row.id;
    });
  }
}
