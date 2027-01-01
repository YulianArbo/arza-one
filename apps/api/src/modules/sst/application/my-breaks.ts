import { Inject, Injectable } from '@nestjs/common';
import type {
  BreakMaterial,
  MyBreaks as MyBreaksView,
  OwnBreak,
  RecordBreak,
} from '@arza/contracts';

import type { Prisma, SstBreak } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { employeeIdOfUser, sstWorkplaceOf } from '../../hr/index.js';
import { activeMinutes, isExpired, minutesBefore, pausedSecondsAt } from '../domain/break-clock.js';
import { programOn } from '../domain/break-compliance.js';
import { myBreaksToday } from './break-day.js';
import {
  materialViews,
  ownBreakView,
  programRows,
  requirePublishedMaterial,
  type ProgramRow,
} from './break-views.js';
import {
  auditSst,
  lockKey,
  sstConflict,
  sstInvalid,
  sstNotFound,
  type SstActor,
  type Target,
} from './sst-support.js';

// Las pausas activas de cada colaborador (B53). La persona sale de la sesión y todas las horas, del
// reloj del servidor: nadie registra por otro ni en días anteriores. Una pausa corta se guarda, pero
// no suma. Es tiempo de trabajo: no toca horas, ausencias ni nómina.

interface Owner extends SstActor {
  readonly employeeId: string;
}

/** Lo que hace la persona se atiende de a una cosa: dos toques seguidos no crean dos pausas. */
async function ownerOf(tx: TenantTransaction, actor: SstActor): Promise<Owner> {
  const employeeId = await ownEmployeeId(tx, actor.userId);
  await lockKey(tx, `sst.break:${actor.tenantId}:${employeeId}`);
  return { ...actor, employeeId };
}

export async function ownEmployeeId(tx: TenantTransaction, userId: string): Promise<string> {
  const employeeId = await employeeIdOfUser(tx, userId);
  if (employeeId === null) {
    throw sstNotFound('Su cuenta no está vinculada como colaborador activo.');
  }
  return employeeId;
}

async function currentProgram(tx: TenantTransaction, date: string): Promise<ProgramRow> {
  const program = programOn(await programRows(tx), date);
  if (program === null) throw sstConflict('SST está preparando el programa de pausas activas.');
  return program;
}

/** La misma llave devuelve la pausa que ya creó; con otros datos es un error. */
async function alreadyMade(
  tx: TenantTransaction,
  owner: Owner,
  key: string,
  expected: { readonly form: string; readonly materialId: string | null },
): Promise<SstBreak | null> {
  const row = await tx.sstBreak.findUnique({
    where: { tenantId_requestKey: { tenantId: owner.tenantId, requestKey: key } },
  });
  if (row === null) return null;
  const same =
    row.employeeId === owner.employeeId &&
    row.form === expected.form &&
    row.materialId === expected.materialId;
  if (!same) throw idempotencyKeyReused();
  return row;
}

type NewBreak = Pick<
  Prisma.SstBreakUncheckedCreateInput,
  | 'materialId'
  | 'activity'
  | 'form'
  | 'status'
  | 'startedAt'
  | 'finishedAt'
  | 'minutes'
  | 'counts'
  | 'requestKey'
> & { readonly startedAt: Date };

/** Guarda la pausa con el cargo, el área y la sede de ese día. La que estuviera abierta se descarta. */
async function store(tx: TenantTransaction, owner: Owner, data: NewBreak): Promise<SstBreak> {
  const discarded = await tx.sstBreak.updateMany({
    where: { employeeId: owner.employeeId, status: 'open' },
    data: { status: 'discarded' },
  });
  const workplace = await sstWorkplaceOf(tx, owner.employeeId);
  const row = await tx.sstBreak.create({
    data: {
      ...data,
      tenantId: owner.tenantId,
      employeeId: owner.employeeId,
      onDate: fromCalendarDate(bogotaToday(data.startedAt)),
      positionName: workplace.position,
      areaName: workplace.area,
      siteName: workplace.site,
    },
  });
  await auditBreak(tx, owner, row, data.status === 'open' ? 'start' : 'record', {
    form: row.form,
    minutes: row.minutes,
    counts: row.counts,
    discarded_open: discarded.count,
  });
  return row;
}

async function auditBreak(
  tx: TenantTransaction,
  owner: Owner,
  row: SstBreak,
  action: string,
  changes: Prisma.InputJsonObject = {},
): Promise<void> {
  await auditSst(tx, owner, {
    action: `sst.break.${action}`,
    entityType: 'sst_break',
    entityId: row.id,
    changes,
  });
}

/** Una pausa que termina ahora no puede haber empezado ayer ni cruzarse con otra. */
async function assertRecordable(tx: TenantTransaction, owner: Owner, startedAt: Date) {
  if (bogotaToday(startedAt) !== bogotaToday(owner.at)) {
    throw sstInvalid('Esa pausa habría empezado ayer. Solo se registran pausas de hoy.');
  }
  const crossed = await tx.sstBreak.count({
    where: { employeeId: owner.employeeId, status: 'done', finishedAt: { gt: startedAt } },
  });
  if (crossed > 0) {
    throw sstConflict('Ya registró una pausa en ese rato. Revise los minutos.');
  }
}

@Injectable()
export class MyBreaks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async today(principal: Principal): Promise<MyBreaksView> {
    const now = this.clock.now();
    return this.database.withTenant(principal, async (tx) =>
      myBreaksToday(tx, await ownEmployeeId(tx, principal.userId), now),
    );
  }

  /** El material publicado, en orden alfabético. */
  async materials(principal: Principal): Promise<BreakMaterial[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.sstBreakMaterial.findMany({
        where: { status: 'published', deletedAt: null },
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        take: 200,
      });
      return materialViews(tx, rows);
    });
  }

  /** Empieza una pausa guiada. La que estuviera abierta se descarta. */
  async start(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    materialId: string,
  ): Promise<OwnBreak> {
    return this.asOwner(principal, meta, async (tx, owner) => {
      const before = await alreadyMade(tx, owner, key, { form: 'guided', materialId });
      if (before !== null) return before;
      await currentProgram(tx, bogotaToday(owner.at));
      const material = await requirePublishedMaterial(tx, materialId);
      return store(tx, owner, {
        materialId,
        activity: material.title,
        form: 'guided',
        status: 'open',
        startedAt: owner.at,
        requestKey: key,
      });
    });
  }

  /** «Ya la hice»: terminó ahora y duró lo que la persona dice. */
  async record(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: RecordBreak,
  ): Promise<OwnBreak> {
    const materialId = input.material_id;
    const form = input.activity === 'group' ? 'led' : 'self_marked';
    return this.asOwner(principal, meta, async (tx, owner) => {
      const before = await alreadyMade(tx, owner, key, { form, materialId });
      if (before !== null) return before;
      const program = await currentProgram(tx, bogotaToday(owner.at));
      const startedAt = minutesBefore(owner.at, input.minutes);
      await assertRecordable(tx, owner, startedAt);
      const ownName = form === 'led' ? 'Pausa dirigida en grupo' : 'Otra, por su cuenta';
      const activity =
        materialId === null ? ownName : (await requirePublishedMaterial(tx, materialId)).title;
      return store(tx, owner, {
        materialId,
        activity,
        form,
        status: 'done',
        startedAt,
        finishedAt: owner.at,
        minutes: input.minutes,
        counts: input.minutes >= program.minMinutes,
        requestKey: key,
      });
    });
  }

  /** Detener el reloj. */
  async pause(principal: Principal, meta: RequestMeta, target: Target): Promise<OwnBreak> {
    return this.change(principal, meta, target, 'pause', (row, at) =>
      row.pausedAt === null ? { pausedAt: at } : null,
    );
  }

  /** Seguir con el reloj; lo que estuvo detenido no suma. */
  async resume(principal: Principal, meta: RequestMeta, target: Target): Promise<OwnBreak> {
    return this.change(principal, meta, target, 'resume', (row, at) =>
      row.pausedAt === null ? null : { pausedAt: null, pausedSeconds: pausedSecondsAt(row, at) },
    );
  }

  /** Termina la pausa. Repetir la petición devuelve la misma pausa terminada. */
  async finish(principal: Principal, meta: RequestMeta, target: Target): Promise<OwnBreak> {
    return this.change(principal, meta, target, 'finish', async (row, at, tx) => {
      const program = await currentProgram(tx, toCalendarDate(row.onDate));
      const minutes = activeMinutes(row, at);
      return {
        status: 'done',
        finishedAt: at,
        pausedAt: null,
        pausedSeconds: pausedSecondsAt(row, at),
        minutes,
        counts: minutes >= program.minMinutes,
      };
    });
  }

  /** `next` devuelve null si la pausa ya quedó como se pide: un reintento no cambia nada. */
  private async change(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    action: 'pause' | 'resume' | 'finish',
    next: (
      row: SstBreak,
      at: Date,
      tx: TenantTransaction,
    ) => BreakChange | null | Promise<BreakChange | null>,
  ): Promise<OwnBreak> {
    return this.asOwner(principal, meta, async (tx, owner) => {
      const row = await tx.sstBreak.findFirst({
        where: { id: target.id, employeeId: owner.employeeId, deletedAt: null },
      });
      if (row === null) throw sstNotFound('La pausa no existe.');
      if (action === 'finish' && row.status === 'done') return row;
      if (row.status !== 'open' || isExpired(row, owner.at)) {
        throw sstConflict('Esa pausa ya no está en curso. Empiece otra.');
      }
      const data = await next(row, owner.at, tx);
      if (data === null) return row;
      const where = { id: row.id, version: target.version };
      if ((await tx.sstBreak.updateMany({ where, data })).count !== 1) throw versionConflict();
      const changed = await tx.sstBreak.findUniqueOrThrow({ where: { id: row.id } });
      const result = { minutes: changed.minutes, counts: changed.counts };
      await auditBreak(tx, owner, changed, action, action === 'finish' ? result : {});
      return changed;
    });
  }

  private async asOwner(
    principal: Principal,
    meta: RequestMeta,
    work: (tx: TenantTransaction, owner: Owner) => Promise<SstBreak>,
  ): Promise<OwnBreak> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) =>
      ownBreakView(await work(tx, await ownerOf(tx, actor))),
    );
  }
}

type BreakChange = Prisma.SstBreakUncheckedUpdateManyInput;
