import { Inject, Injectable } from '@nestjs/common';
import { boardPostSchema, type BoardPost, type OwnActivity } from '@arza/contracts';

import type { HrTraining, HrTrainingAttendance, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import {
  auditHr,
  employeeOfUser,
  hrConflict,
  hrNotFound,
  requireOwnEmployee,
  type HrActor,
} from './hr-support.js';
import { lockSeats, seatsLeft } from './wellbeing-support.js';

// La cartelera de cada colaborador (B53): lo vigente hoy y «Asistiré». La lista de asistencia es la
// de la formación: cancelar la asistencia retira la fila y volver a inscribirse la recupera.

/** Lo que se ve hoy en la cartelera. */
export function currentPosts(today: string): Prisma.HrBoardPostWhereInput {
  const day = fromCalendarDate(today);
  return { deletedAt: null, endedAt: null, startsOn: { lte: day }, endsOn: { gte: day } };
}

type Activity = HrTraining & { readonly attendance: readonly HrTrainingAttendance[] };

function changeable(training: HrTraining, today: string): boolean {
  return training.status === 'scheduled' && toCalendarDate(training.scheduledOn) >= today;
}

/** La actividad con la asistencia propia, que es la única que se carga. */
function activityView(training: Activity, today: string) {
  const own = training.attendance[0];
  return {
    id: training.id,
    title: training.title,
    scheduled_on: toCalendarDate(training.scheduledOn),
    hours: Number(training.hours),
    place: training.place ?? '',
    seats: training.seats,
    status: training.status as OwnActivity['status'],
    seats_left: seatsLeft(training),
    joined: own !== undefined,
    can_change: changeable(training, today),
    attended: own?.attended ?? null,
  };
}

@Injectable()
export class MyWellbeing {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async board(principal: Principal): Promise<BoardPost[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      // Sin ficha de colaborador no hay asistencia propia: el filtro no encuentra ninguna.
      const mine = { employeeId: { in: own === null ? [] : [own.id] }, deletedAt: null };
      const rows = await tx.hrBoardPost.findMany({
        where: currentPosts(today),
        include: { training: { include: { attendance: { where: mine } } } },
        orderBy: [{ pinned: 'desc' }, { startsOn: 'desc' }, { id: 'desc' }],
        take: 200,
      });
      return rows.map((row) =>
        boardPostSchema.parse({
          id: row.id,
          kind: row.kind,
          title: row.title,
          body: row.body,
          starts_on: toCalendarDate(row.startsOn),
          ends_on: toCalendarDate(row.endsOn),
          pinned: row.pinned,
          link_url: row.linkUrl,
          has_image: row.imageFileId !== null,
          activity: row.training === null ? null : activityView(row.training, today),
        }),
      );
    });
  }

  /** Las actividades en las que se inscribió, también cuando ya salieron de la cartelera. */
  async activities(principal: Principal): Promise<OwnActivity[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      if (own === null) return [];
      const mine = { employeeId: own.id, deletedAt: null };
      const rows = await tx.hrTraining.findMany({
        where: { origin: 'board', deletedAt: null, attendance: { some: mine } },
        include: { attendance: { where: mine } },
        orderBy: [{ scheduledOn: 'desc' }, { id: 'asc' }],
      });
      return rows.map((row) => activityView(row, today));
    });
  }

  /** «Asistiré»: repetirlo no toma otro cupo. */
  async join(principal: Principal, meta: RequestMeta, id: string): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const onBoard = { some: currentPosts(bogotaToday(actor.at)) };
      const training = await this.activity(tx, id, { boardPosts: onBoard });
      this.assertChangeable(training, actor);
      const link = { trainingId: id, employeeId: employee.id };
      const row = await tx.hrTrainingAttendance.findFirst({ where: link });
      if (row !== null && row.deletedAt === null) return;
      if (seatsLeft(training) === 0) throw hrConflict('Ya no quedan cupos en esta actividad.');
      await this.moveSeats(tx, id, 1);
      if (row === null) {
        await tx.hrTrainingAttendance.create({ data: { tenantId: actor.tenantId, ...link } });
      } else {
        await tx.hrTrainingAttendance.update({ where: { id: row.id }, data: { deletedAt: null } });
      }
      await this.audit(tx, actor, 'hr.wellbeing.join', id);
    });
  }

  /** «Cancelar asistencia»: devuelve el cupo. */
  async leave(principal: Principal, meta: RequestMeta, id: string): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const training = await this.activity(tx, id);
      this.assertChangeable(training, actor);
      const left = await tx.hrTrainingAttendance.updateMany({
        where: { trainingId: id, employeeId: employee.id, deletedAt: null },
        data: { deletedAt: actor.at },
      });
      if (left.count === 0) return;
      await this.moveSeats(tx, id, -1);
      await this.audit(tx, actor, 'hr.wellbeing.leave', id);
    });
  }

  private async activity(tx: TenantTransaction, id: string, visible: object = {}) {
    await lockSeats(tx, id);
    const row = await tx.hrTraining.findFirst({
      where: { id, origin: 'board', deletedAt: null, ...visible },
    });
    if (row === null) throw hrNotFound('La actividad no existe o ya no está en la cartelera.');
    return row;
  }

  private assertChangeable(training: HrTraining, actor: HrActor): void {
    if (changeable(training, bogotaToday(actor.at))) return;
    throw hrConflict('La actividad ya se hizo o se canceló.');
  }

  /** Solo mientras siga programada: Talento humano pudo cerrar la lista al mismo tiempo. */
  private async moveSeats(tx: TenantTransaction, id: string, change: 1 | -1): Promise<void> {
    const updated = await tx.hrTraining.updateMany({
      where: { id, status: 'scheduled' },
      data: { takenSeats: { increment: change } },
    });
    if (updated.count !== 1) throw hrConflict('La actividad ya se hizo o se canceló.');
  }

  private async audit(tx: TenantTransaction, actor: HrActor, action: string, id: string) {
    await auditHr(tx, actor, {
      action,
      entityType: 'hr_training',
      entityId: id,
      changes: { joined: action === 'hr.wellbeing.join' },
    });
  }
}
