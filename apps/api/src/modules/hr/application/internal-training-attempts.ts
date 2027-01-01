import { Inject, Injectable } from '@nestjs/common';
import { personAttemptsResponseSchema, type PersonAttempts } from '@arza/contracts';

import type { HrTrainingAttempt } from '../../../generated/prisma/client.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { attemptsLeft } from '../domain/training-progress.js';
import { auditHr, hrConflict, hrNotFound, type HrViewer } from './hr-support.js';
import {
  assertOpen,
  internalRow,
  isOpen,
  isSeenBy,
  missingTraining,
  participantsOf,
  requireManaged,
  saveRow,
  type InternalRow,
} from './internal-training-support.js';
import { asLoader } from './training-audience.js';
import { attemptsOf, quizQuestions, resultOf } from './training-quiz-support.js';
import type { VersionedTarget } from './wellbeing-support.js';

// Intentos de una persona (B53): los ven ella, quien cargó la capacitación y Talento humano. Solo
// quien la cargó puede habilitarle otro intento cuando los agotó.

/** Agotó los intentos y no ha aprobado. */
export function needsAttempt(
  row: InternalRow,
  employeeId: string,
  attempts: readonly HrTrainingAttempt[],
): boolean {
  const saved = row.attendance.find((one) => one.employeeId === employeeId);
  if (!isOpen(row) || saved?.approvedAt !== null) return false;
  if (attempts.some(({ submittedAt }) => submittedAt === null)) return false;
  return attemptsLeft(row.maxAttempts, saved.extraAttempts, attempts.length) === 0;
}

@Injectable()
export class InternalTrainingAttempts {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async ofPerson(viewer: HrViewer, id: string, employeeId: string): Promise<PersonAttempts> {
    return asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const row = await internalRow(tx, id);
      if (!isSeenBy(row, loader)) throw missingTraining();
      if (!participantsOf(org, row).some((one) => one.employeeId === employeeId)) {
        throw hrNotFound('La persona no recibe esta capacitación.');
      }
      const questions = await quizQuestions(tx, id);
      const attempts = await attemptsOf(tx, id, employeeId);
      return personAttemptsResponseSchema.parse({
        data: attempts.flatMap((attempt, index) => {
          const result = resultOf(row, questions, attempt, true);
          if (result === null) return [];
          const started_at = attempt.startedAt.toISOString();
          return [{ id: attempt.id, number: index + 1, started_at, ...result }];
        }),
      }).data;
    });
  }

  async grant(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    employeeId: string,
  ): Promise<void> {
    const actor = { ...viewer.principal, at: this.clock.now(), meta };
    await asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertOpen(row);
      if (!participantsOf(org, row).some((one) => one.employeeId === employeeId)) {
        throw hrNotFound('La persona no recibe esta capacitación.');
      }
      if (!needsAttempt(row, employeeId, await attemptsOf(tx, row.id, employeeId))) {
        throw hrConflict('Solo se habilita otro intento a quien los agotó y no ha aprobado.');
      }
      await tx.hrTrainingAttendance.updateMany({
        where: { trainingId: row.id, employeeId },
        data: { extraAttempts: { increment: 1 } },
      });
      await saveRow(tx, row, {});
      await auditHr(tx, actor, {
        action: 'hr.internal_training.attempt_grant',
        entityType: 'hr_training',
        entityId: row.id,
        changes: { code: row.code, employee_id: employeeId },
      });
    });
  }
}
