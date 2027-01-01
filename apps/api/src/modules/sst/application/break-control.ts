import { Inject, Injectable } from '@nestjs/common';
import type { BreakFollowUp, BreakRecord, BreakSummary } from '@arza/contracts';

import type { SstBreak } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  bogotaToday,
  fromCalendarDate,
  toCalendarDate,
  workCalendarBetween,
} from '../../core/index.js';
import {
  sstAbsencesBetween,
  sstPeopleById,
  sstRosterBetween,
  type SstRosterEntry,
} from '../../hr/index.js';
import {
  breakCompliance,
  pausesProgrammedOn,
  programOn,
  type ComplianceInput,
} from '../domain/break-compliance.js';
import { programRows, programView, type ProgramRow } from './break-views.js';
import {
  auditSst,
  sstConflict,
  sstInvalid,
  sstNotFound,
  type SstActor,
  type Target,
} from './sst-support.js';

// Control de las pausas activas (B53). El resumen lleva solo cifras y lo ve quien lee SST; el
// registro con nombres, quién falta y la anulación son solo de SST. Nadie borra una pausa: SST la
// anula con el motivo y deja de contar.

interface Period {
  readonly input: ComplianceInput;
  readonly programs: readonly ProgramRow[];
  readonly roster: readonly SstRosterEntry[];
}

async function periodOf(tx: TenantTransaction, from: string, to: string): Promise<Period> {
  const programs = await programRows(tx);
  const roster = await sstRosterBetween(tx, from, to);
  const breaks = await tx.sstBreak.findMany({
    where: {
      status: 'done',
      counts: true,
      onDate: { gte: fromCalendarDate(from), lte: fromCalendarDate(to) },
    },
    select: { employeeId: true, onDate: true },
  });
  const input = {
    programs,
    calendar: await workCalendarBetween(tx, from, to),
    people: roster,
    absences: await sstAbsencesBetween(tx, from, to),
    breaks: breaks.map(({ employeeId, onDate }) => ({ employeeId, date: toCalendarDate(onDate) })),
  };
  return { input, programs, roster };
}

export async function recordViews(
  tx: TenantTransaction,
  rows: readonly SstBreak[],
): Promise<BreakRecord[]> {
  const people = await sstPeopleById(
    tx,
    rows.map(({ employeeId }) => employeeId),
  );
  return rows.map((row) => {
    const person = people.get(row.employeeId);
    return {
      id: row.id,
      date: toCalendarDate(row.onDate),
      employee: { id: row.employeeId, name: person?.name ?? 'Colaborador' },
      document: person?.document ?? null,
      position: row.positionName,
      area: row.areaName,
      site: row.siteName,
      activity: row.activity,
      form: row.form as BreakRecord['form'],
      status: row.status as BreakRecord['status'],
      started_at: row.startedAt.toISOString(),
      finished_at: (row.finishedAt ?? row.startedAt).toISOString(),
      minutes: row.minutes ?? 0,
      counts: row.counts && row.status === 'done',
      void_reason: row.voidReason,
      version: row.version,
    };
  });
}

@Injectable()
export class BreakControl {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Cifras del día y de su mes hasta ese día, sin nombres. */
  async summary(principal: Principal, asked: string | undefined): Promise<BreakSummary> {
    const date = this.dayOf(asked);
    const from = `${date.slice(0, 7)}-01`;
    return this.database.withTenant(principal, async (tx) => {
      const { input, programs } = await periodOf(tx, from, date);
      const { days, total } = breakCompliance(input, from, date);
      const day = breakCompliance(input, date, date).days[0];
      if (day === undefined) throw new Error('El día consultado no tiene cifras.');
      const program = programOn(programs, date);
      return {
        program: program === null ? null : programView(program, programs),
        day,
        month: total,
        days: days.filter(({ programmed }) => programmed > 0),
      };
    });
  }

  /** El registro de un día, también las cortas y las anuladas. */
  async records(principal: Principal, asked: string | undefined): Promise<BreakRecord[]> {
    const date = fromCalendarDate(this.dayOf(asked));
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.sstBreak.findMany({
        where: { onDate: date, status: { in: ['done', 'voided'] }, deletedAt: null },
        orderBy: [{ startedAt: 'desc' }, { id: 'asc' }],
      });
      return recordViews(tx, rows);
    });
  }

  /** Quién va y a quién le falta ese día. De quien no está solo se dice «ausente». */
  async followUp(principal: Principal, asked: string | undefined): Promise<BreakFollowUp> {
    const date = this.dayOf(asked);
    return this.database.withTenant(principal, async (tx) => {
      const { input, roster } = await periodOf(tx, date, date);
      const programmed = pausesProgrammedOn(input.programs, input.calendar, date);
      const data = roster.map(({ id, name }) => {
        const absent = input.absences.get(id)?.has(date) ?? false;
        const counted = input.breaks.filter(({ employeeId }) => employeeId === id).length;
        return {
          employee: { id, name },
          absent,
          programmed: absent ? 0 : programmed,
          counted,
        };
      });
      return { date, data };
    });
  }

  async void(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    reason: string,
  ): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.sstBreak.findFirst({ where: { id: target.id, deletedAt: null } });
      if (row === null) throw sstNotFound('La pausa no existe.');
      if (row.status !== 'done') throw sstConflict('Solo se anula una pausa terminada.');
      const updated = await tx.sstBreak.updateMany({
        where: { id: row.id, version: target.version, status: 'done' },
        data: { status: 'voided', voidReason: reason, voidedAt: actor.at, voidedBy: actor.userId },
      });
      if (updated.count !== 1) throw versionConflict();
      await auditSst(tx, actor, {
        action: 'sst.break.void',
        entityType: 'sst_break',
        entityId: row.id,
        changes: { reason, date: toCalendarDate(row.onDate), counted: row.counts },
      });
    });
  }

  /** El día pedido o el de hoy en Colombia; nunca uno que no ha llegado. */
  private dayOf(asked: string | undefined): string {
    const today = bogotaToday(this.clock.now());
    if (asked !== undefined && asked > today) throw sstInvalid('Escoja un día que ya llegó.');
    return asked ?? today;
  }
}
