import { Inject, Injectable } from '@nestjs/common';
import { MIN_TRAINING_QUESTIONS, type RecordSessionAttendance } from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { recipientsOf } from '../domain/training-audience.js';
import {
  auditHr,
  hrConflict,
  hrInvalid,
  hrNotFound,
  type HrActor,
  type HrViewer,
} from './hr-support.js';
import { notifyTraining } from './internal-training-notices.js';
import { fixParticipants } from './internal-training-participants.js';
import {
  assertEditable,
  assertOpen,
  figuresOf,
  internalRow,
  isSeenBy,
  lockTraining,
  missingTraining,
  participantsOf,
  requireManaged,
  saveRow,
  scopeOf,
  type InternalRow,
} from './internal-training-support.js';
import { asLoader, scopeFor, type LoaderContext } from './training-audience.js';
import { settleAttempts } from './training-quiz-support.js';
import { buildReport } from './training-report-data.js';
import { assertOwnFile, type VersionedTarget } from './wellbeing-support.js';

// El recorrido de una capacitación interna (B53): publicar, registrar la asistencia de la sesión,
// cerrar o cancelar. Nada de esto genera sanciones, notas de desempeño ni novedades.

/** Sin material o sin las cinco preguntas no se publica, ni por la pantalla ni por la API. */
function assertReady(row: InternalRow, today: string): void {
  if (row.stage !== 'draft') throw hrConflict('La capacitación ya se publicó.');
  if (row.materials.length === 0) {
    throw hrInvalid('Falta el material: agregue al menos un archivo o un enlace.');
  }
  if (row._count.questions < MIN_TRAINING_QUESTIONS) {
    throw hrInvalid(
      `El cuestionario necesita al menos ${String(MIN_TRAINING_QUESTIONS)} preguntas para publicar.`,
    );
  }
  const date = row.dueOn ?? row.scheduledOn;
  if (toCalendarDate(date) < today) throw hrInvalid('La fecha ya pasó: cámbiela para publicar.');
}

function assertSession(row: InternalRow, input: RecordSessionAttendance, today: string): void {
  assertOpen(row);
  if (row.modality !== 'scheduled') {
    throw hrConflict('A su ritmo no se registra asistencia: cada persona abre el material.');
  }
  if (toCalendarDate(row.scheduledOn) > today) {
    throw hrInvalid('La asistencia se registra desde el día de la sesión.');
  }
  const invited = new Map(row.attendance.map((one) => [one.employeeId, one]));
  for (const { employee_id, attended } of input.attendance) {
    const person = invited.get(employee_id);
    if (person === undefined) throw hrNotFound('Alguna persona no está convocada.');
    if (!attended && person.approvedAt !== null) {
      throw hrConflict('Alguna persona ya aprobó: su asistencia no se quita.');
    }
  }
}

/** Cuándo se hace, para el aviso. */
function whenOf(row: InternalRow, today: string) {
  return {
    id: row.id,
    due_on: row.dueOn === null ? null : toCalendarDate(row.dueOn),
    scheduled_on: row.modality === 'scheduled' ? toCalendarDate(row.scheduledOn) : today,
    start_time: row.startTime,
  };
}

@Injectable()
export class InternalTrainingActions {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** El alcance se calcula otra vez: quien cambió de cargo ya no publica a su equipo anterior. */
  async publish(viewer: HrViewer, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    const actor = this.actor(viewer, meta);
    await asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertEditable(row);
      const today = bogotaToday(actor.at);
      const scope = scopeFor(org, loader, {
        audience: scopeOf(row).audience,
        area_id: row.areaId,
        employee_ids: row.audienceEmployeeIds,
      });
      assertReady(row, today);
      const people = recipientsOf(org, scope).map(({ id }) => id);
      if (people.length === 0) throw hrInvalid('La capacitación no le llega a ninguna persona.');
      await saveRow(tx, row, {
        stage: 'published',
        publishedAt: actor.at,
        companyWide: scope.companyWide,
        ownerPositionId: scope.ownerPositionId,
        ...(row.modality === 'self_paced' ? { scheduledOn: fromCalendarDate(today) } : {}),
      });
      if (row.modality === 'scheduled') await fixParticipants(tx, row, people, actor.at);
      await notifyTraining(tx, actor, org, {
        event: 'assigned',
        when: whenOf(row, today),
        employeeIds: people,
      });
      await this.audit({ tx }, actor, row, 'publish', { people: people.length });
    });
  }

  /** Avisa a quienes no han terminado; una vez al día, con la fecha de Colombia. */
  async remind(viewer: HrViewer, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    const actor = this.actor(viewer, meta);
    await asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertOpen(row);
      const today = bogotaToday(actor.at);
      if (row.lastReminderAt !== null && bogotaToday(row.lastReminderAt) === today) {
        throw hrConflict('Hoy ya les recordó. Puede hacerlo otra vez mañana.');
      }
      const missing = participantsOf(org, row).filter(({ approvedAt }) => approvedAt === null);
      if (missing.length === 0) throw hrConflict('Ya terminaron todas las personas.');
      await saveRow(tx, row, { lastReminderAt: actor.at });
      await notifyTraining(tx, actor, org, {
        event: 'reminded',
        when: whenOf(row, today),
        employeeIds: missing.map(({ employeeId }) => employeeId),
      });
      await this.audit({ tx }, actor, row, 'remind', { people: missing.length });
    });
  }

  async attendance(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    input: RecordSessionAttendance,
  ): Promise<void> {
    const actor = this.actor(viewer, meta);
    await asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertSession(row, input, bogotaToday(actor.at));
      await assertOwnFile(tx, viewer.principal, input.evidence_file_id, 'evidence');
      for (const attended of [true, false]) {
        const ids = input.attendance.filter((one) => one.attended === attended);
        await tx.hrTrainingAttendance.updateMany({
          where: {
            trainingId: row.id,
            employeeId: { in: ids.map(({ employee_id }) => employee_id) },
            deletedAt: null,
          },
          data: { attended },
        });
      }
      await saveRow(tx, row, { evidenceFileId: input.evidence_file_id });
      await this.audit({ tx }, actor, row, 'attendance', {
        attended: input.attendance.filter(({ attended }) => attended).length,
        registered: input.attendance.length,
      });
    });
  }

  /** La cierra quien la cargó o Talento humano; el informe queda definitivo y no cambia más. */
  async close(viewer: HrViewer, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    const actor = this.actor(viewer, meta);
    await asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      await lockTraining(tx, target.id);
      const row = await internalRow(tx, target.id);
      if (!isSeenBy(row, loader)) throw missingTraining();
      if (row.version !== target.version) throw versionConflict();
      assertOpen(row);
      // Lo que alguien tenga a medias se califica con lo que alcanzó a responder.
      await settleAttempts(tx, row, actor.at, { all: true });
      const settled = await internalRow(tx, target.id);
      const people = participantsOf(org, settled);
      const report = await buildReport(tx, org, settled, { at: actor.at, closedBy: actor.userId });
      await fixParticipants(
        tx,
        settled,
        people.map(({ employeeId }) => employeeId),
        actor.at,
      );
      const final = { stage: 'closed', status: 'held', closedAt: actor.at, finalFigures: report };
      await saveRow(tx, row, final);
      await this.audit({ tx }, actor, row, 'close', figuresOf(people));
    });
  }

  async cancel(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    reason: string,
  ): Promise<void> {
    const actor = this.actor(viewer, meta);
    await asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertEditable(row);
      await settleAttempts(tx, row, actor.at, { all: true });
      await saveRow(tx, row, { status: 'cancelled', cancelReason: reason });
      await this.audit({ tx }, actor, row, 'cancel', { stage: row.stage });
    });
  }

  private actor(viewer: HrViewer, meta: RequestMeta): HrActor {
    return { ...viewer.principal, at: this.clock.now(), meta };
  }

  private async audit(
    { tx }: Pick<LoaderContext, 'tx'>,
    actor: HrActor,
    row: InternalRow,
    action: 'publish' | 'remind' | 'attendance' | 'close' | 'cancel',
    changes: Prisma.InputJsonObject,
  ): Promise<void> {
    await auditHr(tx, actor, {
      action: `hr.internal_training.${action}`,
      entityType: 'hr_training',
      entityId: row.id,
      changes: { code: row.code, ...changes },
    });
  }
}
