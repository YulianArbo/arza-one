import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { nextBusinessCode } from '../../core/index.js';
import { auditHr, lockKey, type HrActor, type HrViewer } from './hr-support.js';
import {
  internalRow,
  isManagedBy,
  missingTraining,
  scopeOf,
  type InternalRow,
} from './internal-training-support.js';
import { quizQuestions } from './training-quiz-support.js';
import { asLoader, scopeFor, type Loader, type OrgSnapshot } from './training-audience.js';
import { TRAININGS } from './trainings.js';

// Copia de una capacitación interna (B53): un borrador nuevo con los mismos datos, material y
// preguntas. Es la forma de corregir un cuestionario publicado. No trae personas, notas ni soportes,
// y el plazo o la fecha se cambian antes de publicar si ya pasaron.

function contentOf(row: InternalRow) {
  return {
    title: row.title,
    description: row.description,
    hours: row.hours,
    mandatory: row.mandatory,
    countsForSst: row.countsForSst,
    modality: row.modality,
    dueOn: row.dueOn,
    scheduledOn: row.scheduledOn,
    startTime: row.startTime,
    place: row.place,
    meetingUrl: row.meetingUrl,
    passScore: row.passScore,
    maxAttempts: row.maxAttempts,
    timeLimitMinutes: row.timeLimitMinutes,
    shuffle: row.shuffle,
    showAnswers: row.showAnswers,
    adherenceGoal: row.adherenceGoal,
  };
}

/** El borrador: el alcance se revisa otra vez contra el organigrama de hoy. */
function draftOf(org: OrgSnapshot, loader: Loader, source: InternalRow) {
  const { audience, areaId, employeeIds } = scopeOf(source);
  const scope = scopeFor(org, loader, {
    audience,
    area_id: areaId,
    employee_ids: [...employeeIds],
  });
  return {
    ...contentOf(source),
    audience: scope.audience,
    areaId: scope.areaId,
    audienceEmployeeIds: [...scope.employeeIds],
    companyWide: scope.companyWide,
    ownerPositionId: scope.ownerPositionId,
    kind: 'training',
    origin: 'internal',
    stage: 'draft',
  };
}

async function copyParts(tx: TenantTransaction, from: InternalRow, to: string): Promise<void> {
  const link = { tenantId: from.tenantId, trainingId: to };
  await tx.hrTrainingMaterial.createMany({
    data: from.materials.map(({ title, fileId, url }, index) => ({
      ...link,
      title,
      fileId,
      url,
      position: index + 1,
    })),
  });
  const questions = await quizQuestions(tx, from.id);
  await tx.hrTrainingQuestion.createMany({
    data: questions.map(({ kind, prompt, points, explanation, options, answer }, index) => ({
      ...link,
      kind,
      prompt,
      points,
      explanation,
      options,
      answer: [...answer] satisfies Prisma.InputJsonArray,
      position: index + 1,
    })),
  });
}

@Injectable()
export class InternalTrainingCopy {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async copy(viewer: HrViewer, meta: RequestMeta, key: string, id: string): Promise<string> {
    const actor: HrActor = { ...viewer.principal, at: this.clock.now(), meta };
    return asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const source = await internalRow(tx, id);
      if (!isManagedBy(source, loader)) throw missingTraining();
      const { tenantId, userId } = actor;
      const requestKey = `internal-copy:${userId}:${id}:${key}`;
      await lockKey(tx, `hr.training:${tenantId}:${requestKey}`);
      const previous = await tx.hrTraining.findUnique({
        where: { tenantId_requestKey: { tenantId, requestKey } },
      });
      if (previous !== null) return previous.id;
      const code = await nextBusinessCode(tx, 'hr.training', actor.at, TRAININGS);
      const row = await tx.hrTraining.create({
        data: { ...draftOf(org, loader, source), tenantId, code, ownerId: userId, requestKey },
      });
      await copyParts(tx, source, row.id);
      await auditHr(tx, actor, {
        action: 'hr.internal_training.copy',
        entityType: 'hr_training',
        entityId: row.id,
        changes: { code, copied_from: source.code },
      });
      return row.id;
    });
  }
}
