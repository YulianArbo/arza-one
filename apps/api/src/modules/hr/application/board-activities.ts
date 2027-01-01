import type { BoardActivityInput, SaveBoardPost } from '@arza/contracts';

import type { HrTraining } from '../../../generated/prisma/client.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  bogotaToday,
  fromCalendarDate,
  nextBusinessCode,
  toCalendarDate,
} from '../../core/index.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, type HrActor } from './hr-support.js';
import { TRAININGS } from './trainings.js';
import { lockSeats } from './wellbeing-support.js';

// La actividad de una publicación es una formación de clase «bienestar» con inscripción abierta
// (B53): lleva su código FOR y la asistencia se registra como en las demás.

function dataOf(post: SaveBoardPost, activity: BoardActivityInput) {
  return {
    title: post.title,
    scheduledOn: fromCalendarDate(activity.scheduled_on),
    hours: activity.hours,
    place: activity.place,
    seats: activity.seats,
  };
}

function auditOf(
  row: ReturnType<typeof dataOf> | Pick<HrTraining, keyof ReturnType<typeof dataOf>>,
) {
  return {
    title: row.title,
    scheduled_on: toCalendarDate(row.scheduledOn),
    hours: Number(row.hours),
    place: row.place,
    seats: row.seats,
  };
}

function assertDate(actor: HrActor, date: string): void {
  if (date < bogotaToday(actor.at)) throw hrInvalid('La fecha de la actividad ya pasó.');
}

export async function createBoardActivity(
  tx: TenantTransaction,
  actor: HrActor,
  post: SaveBoardPost,
  activity: BoardActivityInput,
): Promise<string> {
  assertDate(actor, activity.scheduled_on);
  const code = await nextBusinessCode(tx, 'hr.training', actor.at, TRAININGS);
  const row = await tx.hrTraining.create({
    data: {
      ...dataOf(post, activity),
      tenantId: actor.tenantId,
      code,
      kind: 'wellbeing',
      origin: 'board',
      openEnrollment: true,
      // La publicación ya evita repetirla; el código es único y sirve de llave.
      requestKey: `board:${code}`,
    },
  });
  await auditHr(tx, actor, {
    action: 'hr.training.create',
    entityType: 'hr_training',
    entityId: row.id,
    changes: { code, kind: row.kind, ...auditOf(row) },
  });
  return row.id;
}

/** Cambia la fecha, el lugar o los cupos mientras siga programada. */
export async function updateBoardActivity(
  tx: TenantTransaction,
  actor: HrActor,
  id: string,
  post: SaveBoardPost,
  activity: BoardActivityInput,
): Promise<void> {
  await lockSeats(tx, id);
  const row = await tx.hrTraining.findFirst({ where: { id, deletedAt: null } });
  if (row === null) throw hrNotFound('La actividad no existe.');
  const data = dataOf(post, activity);
  const changes = changesBetween(auditOf(row), auditOf(data));
  if (Object.keys(changes).length === 0) return;
  if ('scheduled_on' in changes) assertDate(actor, activity.scheduled_on);
  if (activity.seats !== null && activity.seats < row.takenSeats) {
    throw hrConflict(
      `Ya hay ${String(row.takenSeats)} personas inscritas: deje al menos esos cupos.`,
    );
  }
  const updated = await tx.hrTraining.updateMany({ where: { id, status: 'scheduled' }, data });
  if (updated.count !== 1) throw hrConflict('La actividad ya se hizo o se canceló.');
  await auditHr(tx, actor, {
    action: 'hr.training.update',
    entityType: 'hr_training',
    entityId: id,
    changes,
  });
}
