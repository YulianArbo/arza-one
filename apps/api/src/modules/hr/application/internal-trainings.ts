import { Inject, Injectable } from '@nestjs/common';
import type {
  InternalTraining,
  InternalTrainingDetail,
  SaveInternalTraining,
  TrainingAudienceOptions,
} from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  bogotaToday,
  fromCalendarDate,
  nextBusinessCode,
  toCalendarDate,
} from '../../core/index.js';
import { recipientsOf, type TrainingScope } from '../domain/training-audience.js';
import {
  auditHr,
  hrConflict,
  hrInvalid,
  lockKey,
  type HrActor,
  type HrViewer,
} from './hr-support.js';
import { notifyTraining } from './internal-training-notices.js';
import { fixParticipants } from './internal-training-participants.js';
import {
  assertEditable,
  internalRow,
  isSeenBy,
  missingTraining,
  participantsOf,
  requireManaged,
  saveRow,
  scopeOf,
  WITH_DETAIL,
  type InternalRow,
} from './internal-training-support.js';
import { quizRulesOf, trainingDetail, trainingList } from './internal-training-views.js';
import {
  asLoader,
  audienceOptions,
  scopeFor,
  type Loader,
  type LoaderContext,
} from './training-audience.js';
import { TRAININGS } from './trainings.js';
import type { VersionedTarget } from './wellbeing-support.js';

// Capacitaciones internas (B53): cargarlas, cambiarlas y consultarlas. El código FOR se asigna con
// el borrador. Se publican en internal-training-actions.ts.

const stored = (date: string | null) => (date === null ? null : fromCalendarDate(date));

function scopeData(scope: TrainingScope) {
  return {
    audience: scope.audience,
    areaId: scope.areaId,
    audienceEmployeeIds: [...scope.employeeIds],
    companyWide: scope.companyWide,
    ownerPositionId: scope.ownerPositionId,
  };
}

function contentData(input: SaveInternalTraining, today: string) {
  return {
    title: input.title,
    description: input.objective,
    hours: input.hours,
    mandatory: input.mandatory,
    countsForSst: input.counts_for_sst,
    modality: input.modality,
    dueOn: stored(input.due_on),
    // A su ritmo no tiene día propio: lleva el de la publicación.
    scheduledOn: fromCalendarDate(input.scheduled_on ?? today),
    startTime: input.start_time,
    place: input.place,
    meetingUrl: input.meeting_url,
    passScore: input.quiz.pass_score,
    maxAttempts: input.quiz.max_attempts,
    timeLimitMinutes: input.quiz.time_limit_minutes,
    shuffle: input.quiz.shuffle,
    showAnswers: input.quiz.show_answers,
    adherenceGoal: input.quiz.adherence_goal,
  };
}

/** El plazo o el día de la sesión no puede haber pasado; el que ya tenía se respeta. */
function assertDate(input: SaveInternalTraining, today: string, previous: string | null): void {
  const date = input.due_on ?? input.scheduled_on ?? today;
  if (date < today && date !== previous) throw hrInvalid('La fecha ya pasó.');
}

/** Publicada, ni el cuestionario ni la forma de hacerla cambian. */
function assertPublishedChange(row: InternalRow, input: SaveInternalTraining): void {
  const rules = quizRulesOf(row);
  const sameRules = (Object.keys(rules) as (keyof typeof rules)[]).every(
    (rule) => rules[rule] === input.quiz[rule],
  );
  if (!sameRules || row.modality !== input.modality) {
    throw hrConflict('Ya está publicada: el cuestionario y la modalidad no cambian.');
  }
  const moved = input.scheduled_on !== toCalendarDate(row.scheduledOn);
  if (row.evidenceFileId !== null && moved) {
    throw hrConflict('La asistencia ya se registró: la fecha de la sesión no cambia.');
  }
}

@Injectable()
export class InternalTrainings {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async options(viewer: HrViewer): Promise<TrainingAudienceOptions> {
    return asLoader(this.database, viewer, ({ tx, org, loader }) =>
      audienceOptions(tx, org, loader),
    );
  }

  /** Las que cargó; Talento humano ve además todas las publicadas. */
  async list(viewer: HrViewer): Promise<InternalTraining[]> {
    return asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const mine = { ownerId: loader.userId };
      const rows = await tx.hrTraining.findMany({
        where: {
          origin: 'internal',
          deletedAt: null,
          ...(loader.managesAll ? { OR: [mine, { publishedAt: { not: null } }] } : mine),
        },
        include: WITH_DETAIL,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 300,
      });
      const seen = rows.filter((row) => isSeenBy(row, loader));
      return trainingList(tx, org, loader, seen);
    });
  }

  async get(viewer: HrViewer, id: string): Promise<InternalTrainingDetail> {
    return asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const row = await internalRow(tx, id);
      if (!isSeenBy(row, loader)) throw missingTraining();
      return trainingDetail(tx, org, loader, row);
    });
  }

  async create(
    viewer: HrViewer,
    meta: RequestMeta,
    key: string,
    input: SaveInternalTraining,
  ): Promise<string> {
    const actor: HrActor = { ...viewer.principal, at: this.clock.now(), meta };
    return asLoader(this.database, viewer, async (context) => {
      const { tx, org, loader } = context;
      const scope = scopeFor(org, loader, input);
      const previous = await this.replayed(context, actor, key, input);
      if (previous !== null) return previous;
      const today = bogotaToday(actor.at);
      assertDate(input, today, null);
      const code = await nextBusinessCode(tx, 'hr.training', actor.at, TRAININGS);
      const row = await tx.hrTraining.create({
        data: {
          ...contentData(input, today),
          ...scopeData(scope),
          tenantId: actor.tenantId,
          code,
          kind: 'training',
          origin: 'internal',
          stage: 'draft',
          ownerId: actor.userId,
          requestKey: requestKeyOf(loader, key),
        },
      });
      await this.audit(context, actor, row.id, 'create', { code, ...auditOf(input, scope) });
      return row.id;
    });
  }

  /** Cambiar el alcance o el contenido de una publicada no borra lo que alguien ya aprobó. */
  async update(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    input: SaveInternalTraining,
  ): Promise<void> {
    const actor: HrActor = { ...viewer.principal, at: this.clock.now(), meta };
    await asLoader(this.database, viewer, async (context) => {
      const { tx, org, loader } = context;
      const row = await requireManaged(tx, loader, target);
      assertEditable(row);
      const scope = scopeFor(org, loader, input);
      const today = bogotaToday(actor.at);
      const date = row.dueOn ?? row.scheduledOn;
      assertDate(input, today, toCalendarDate(date));
      const published = row.stage === 'published';
      if (published) assertPublishedChange(row, input);
      // A su ritmo y publicada, conserva el día en que se publicó.
      const since = published ? toCalendarDate(row.scheduledOn) : today;
      await saveRow(tx, row, { ...contentData(input, since), ...scopeData(scope) });
      if (published) await this.reinvite(context, actor, row, scope, { ...input, since });
      await this.audit(context, actor, row.id, 'update', {
        before: { title: row.title, audience: row.audience, area_id: scopeOf(row).areaId },
        ...auditOf(input, scope),
      });
    });
  }

  /** Con fecha, la lista se ajusta al nuevo alcance; a quien le llega por primera vez se le avisa. */
  private async reinvite(
    { tx, org }: LoaderContext,
    actor: HrActor,
    row: InternalRow,
    scope: TrainingScope,
    input: SaveInternalTraining & { readonly since: string },
  ): Promise<void> {
    const before = new Set(participantsOf(org, row).map(({ employeeId }) => employeeId));
    const reached = recipientsOf(org, scope).map(({ id }) => id);
    if (reached.length === 0) throw hrInvalid('La capacitación no le llega a ninguna persona.');
    if (row.modality === 'scheduled') await fixParticipants(tx, row, reached, actor.at);
    const { due_on, start_time, since } = input;
    await notifyTraining(tx, actor, org, {
      event: 'assigned',
      when: { id: row.id, due_on, start_time, scheduled_on: input.scheduled_on ?? since },
      employeeIds: reached.filter((id) => !before.has(id)),
    });
  }

  private async replayed(
    { tx, loader }: LoaderContext,
    { tenantId }: HrActor,
    key: string,
    input: SaveInternalTraining,
  ): Promise<string | null> {
    const requestKey = requestKeyOf(loader, key);
    await lockKey(tx, `hr.training:${tenantId}:${requestKey}`);
    const existing = await tx.hrTraining.findUnique({
      where: { tenantId_requestKey: { tenantId, requestKey } },
    });
    if (existing === null) return null;
    if (existing.title !== input.title) throw idempotencyKeyReused();
    return existing.id;
  }

  private async audit(
    { tx }: LoaderContext,
    actor: HrActor,
    id: string,
    action: 'create' | 'update',
    changes: Prisma.InputJsonObject,
  ): Promise<void> {
    await auditHr(tx, actor, {
      action: `hr.internal_training.${action}`,
      entityType: 'hr_training',
      entityId: id,
      changes,
    });
  }
}

/** La llave es de quien carga: dos personas no se cruzan con la misma. */
function requestKeyOf(loader: Loader, key: string): string {
  return `internal:${loader.userId}:${key}`;
}

function auditOf(input: SaveInternalTraining, scope: TrainingScope): Prisma.InputJsonObject {
  return {
    title: input.title,
    audience: scope.audience,
    area_id: scope.areaId,
    chosen_people: scope.employeeIds.length,
    company_wide: scope.companyWide,
    modality: input.modality,
    due_on: input.due_on,
    scheduled_on: input.scheduled_on,
    mandatory: input.mandatory,
    counts_for_sst: input.counts_for_sst,
    quiz: { ...input.quiz },
  };
}
