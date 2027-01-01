import { Inject, Injectable } from '@nestjs/common';
import {
  managedBoardPostSchema,
  type BoardActivityInput,
  type HrRef,
  type ManagedBoardPost,
  type SaveBoardPost,
} from '@arza/contracts';

import type {
  HrBoardPost,
  HrTraining,
  HrTrainingAttendance,
} from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  announcementStatus,
  bogotaToday,
  fromCalendarDate,
  toCalendarDate,
} from '../../core/index.js';
import { createBoardActivity, updateBoardActivity } from './board-activities.js';
import {
  auditHr,
  employeeRefsById,
  hrConflict,
  hrInvalid,
  hrNotFound,
  lockKey,
  type HrActor,
} from './hr-support.js';
import { assertOwnFile, type VersionedTarget } from './wellbeing-support.js';

// La cartelera que publica Talento humano (B53). Cada publicación sale y se retira sola según sus
// fechas de Colombia. Terminarla no cancela su actividad: eso se hace en la formación.

type PostRow = HrBoardPost & {
  readonly training: (HrTraining & { readonly attendance: HrTrainingAttendance[] }) | null;
};

const WITH_TRAINING = {
  training: { include: { attendance: { where: { deletedAt: null } } } },
} as const;

function dataOf(input: SaveBoardPost) {
  return {
    kind: input.kind,
    title: input.title,
    body: input.body,
    startsOn: fromCalendarDate(input.starts_on),
    endsOn: fromCalendarDate(input.ends_on),
    linkUrl: input.link_url,
    imageFileId: input.image_file_id,
  };
}

function auditOf(row: Pick<HrBoardPost, keyof ReturnType<typeof dataOf>>) {
  return {
    kind: row.kind,
    title: row.title,
    body: row.body,
    starts_on: toCalendarDate(row.startsOn),
    ends_on: toCalendarDate(row.endsOn),
    link_url: row.linkUrl,
    image_file_id: row.imageFileId,
  };
}

function statusOf(row: HrBoardPost, today: string) {
  const { starts_on: startsOn, ends_on: endsOn } = auditOf(row);
  return announcementStatus({ startsOn, endsOn, ended: row.endedAt !== null }, today);
}

function activityView(training: PostRow['training'], people: ReadonlyMap<string, HrRef>) {
  if (training === null) return null;
  return {
    id: training.id,
    code: training.code,
    scheduled_on: toCalendarDate(training.scheduledOn),
    hours: Number(training.hours),
    place: training.place,
    seats: training.seats,
    taken_seats: training.takenSeats,
    status: training.status,
    attendees: training.attendance.map((entry) => ({
      employee: people.get(entry.employeeId) ?? { id: entry.employeeId, name: 'Colaborador' },
      attended: entry.attended,
      evaluation: entry.evaluation,
      version: entry.version,
    })),
    version: training.version,
  };
}

@Injectable()
export class BoardPosts {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<ManagedBoardPost[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrBoardPost.findMany({
        where: { deletedAt: null },
        include: WITH_TRAINING,
        orderBy: [{ pinned: 'desc' }, { startsOn: 'desc' }, { id: 'desc' }],
        take: 300,
      });
      const people = await employeeRefsById(
        tx,
        rows.flatMap((row) => row.training?.attendance.map(({ employeeId }) => employeeId) ?? []),
      );
      return rows.map((row) =>
        managedBoardPostSchema.parse({
          ...auditOf(row),
          id: row.id,
          pinned: row.pinned,
          status: statusOf(row, today),
          activity: activityView(row.training, people),
          version: row.version,
        }),
      );
    });
  }

  async create(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: SaveBoardPost,
  ): Promise<string> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `hr.board_post:${actor.tenantId}:${key}`);
      const existing = await tx.hrBoardPost.findUnique({
        where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: key } },
      });
      if (existing !== null) {
        if (existing.title !== input.title) throw idempotencyKeyReused();
        return existing.id;
      }
      if (input.ends_on < bogotaToday(actor.at)) {
        throw hrInvalid('La publicación no puede terminar antes de hoy.');
      }
      if (input.image_file_id !== null) {
        await assertOwnFile(tx, principal, input.image_file_id, 'image');
      }
      const trainingId = await this.activityOf(tx, actor, input, null);
      const row = await tx.hrBoardPost.create({
        data: { ...dataOf(input), tenantId: actor.tenantId, trainingId, requestKey: key },
      });
      await auditHr(tx, actor, {
        action: 'hr.board_post.create',
        entityType: 'hr_board_post',
        entityId: row.id,
        changes: { ...auditOf(row), training_id: trainingId },
      });
      return row.id;
    });
  }

  async update(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    input: SaveBoardPost,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target);
      const image = input.image_file_id;
      if (image !== null && image !== row.imageFileId) {
        await assertOwnFile(tx, principal, image, 'image');
      }
      const trainingId = await this.activityOf(tx, actor, input, row.trainingId);
      const data = dataOf(input);
      await this.write(tx, target, { ...data, trainingId });
      await auditHr(tx, actor, {
        action: 'hr.board_post.update',
        entityType: 'hr_board_post',
        entityId: row.id,
        changes: changesBetween(
          { ...auditOf(row), training_id: row.trainingId },
          { ...auditOf(data), training_id: trainingId },
        ),
      });
    });
  }

  async pin(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    pinned: boolean,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target);
      await this.write(tx, target, { pinned });
      await auditHr(tx, actor, {
        action: 'hr.board_post.pin',
        entityType: 'hr_board_post',
        entityId: row.id,
        changes: changesBetween({ pinned: row.pinned }, { pinned }),
      });
    });
  }

  async end(principal: Principal, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target);
      await this.write(tx, target, { endedAt: actor.at });
      await auditHr(tx, actor, {
        action: 'hr.board_post.end',
        entityType: 'hr_board_post',
        entityId: row.id,
        changes: { status: { from: statusOf(row, bogotaToday(actor.at)), to: 'ended' } },
      });
    });
  }

  /** La formación de la publicación: la crea, la actualiza o, si no lleva inscripción, ninguna. */
  private async activityOf(
    tx: TenantTransaction,
    actor: HrActor,
    input: SaveBoardPost,
    trainingId: string | null,
  ): Promise<string | null> {
    const activity: BoardActivityInput | null = input.activity;
    if (trainingId === null) {
      return activity === null ? null : createBoardActivity(tx, actor, input, activity);
    }
    if (activity === null) {
      throw hrConflict('La actividad ya tiene lista de asistencia: cancélela en vez de quitarla.');
    }
    await updateBoardActivity(tx, actor, trainingId, input, activity);
    return trainingId;
  }

  private async write(
    tx: TenantTransaction,
    target: VersionedTarget,
    data: Parameters<TenantTransaction['hrBoardPost']['updateMany']>[0]['data'],
  ): Promise<void> {
    const updated = await tx.hrBoardPost.updateMany({
      where: { id: target.id, version: target.version },
      data,
    });
    if (updated.count !== 1) throw versionConflict();
  }

  /** Una publicación terminada a mano ya no se toca: se publica otra. */
  private async current(tx: TenantTransaction, target: VersionedTarget): Promise<HrBoardPost> {
    const row = await tx.hrBoardPost.findFirst({ where: { id: target.id, deletedAt: null } });
    if (row === null) throw hrNotFound('La publicación no existe.');
    if (row.version !== target.version) throw versionConflict();
    if (row.endedAt !== null) throw hrConflict('La publicación ya se terminó.');
    return row;
  }
}
