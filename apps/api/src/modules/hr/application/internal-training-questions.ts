import { Inject, Injectable } from '@nestjs/common';
import {
  trainingQuestionSchema,
  type SaveTrainingQuestion,
  type TrainingQuestion,
} from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { editableQuestion, storedQuestion } from '../domain/quiz-question.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, type HrViewer } from './hr-support.js';
import {
  internalRow,
  isSeenBy,
  missingTraining,
  requireManaged,
  saveRow,
  type InternalRow,
} from './internal-training-support.js';
import { asLoader } from './training-audience.js';
import { quizQuestions } from './training-quiz-support.js';
import type { VersionedTarget } from './wellbeing-support.js';

// Preguntas del cuestionario (B53): las escribe quien carga la capacitación y solo mientras sea
// borrador. Publicada no cambian: para corregirla se cierra y se carga otra a partir de una copia.

function questionData(input: SaveTrainingQuestion) {
  const { options, answer } = storedQuestion(input);
  const { kind, prompt, points, explanation } = input;
  return { kind, prompt, points, explanation, options, answer };
}

async function requireQuestion(
  tx: TenantTransaction,
  trainingId: string,
  id: string,
): Promise<void> {
  const where = { id, trainingId, deletedAt: null };
  const question = await tx.hrTrainingQuestion.findFirst({ where, select: { id: true } });
  if (question === null) throw hrNotFound('La pregunta no existe.');
}

@Injectable()
export class InternalTrainingQuestions {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(viewer: HrViewer, id: string): Promise<TrainingQuestion[]> {
    return asLoader(this.database, viewer, async ({ tx, loader }) => {
      if (!isSeenBy(await internalRow(tx, id), loader)) throw missingTraining();
      const questions = await quizQuestions(tx, id);
      return questions.map((question, index) =>
        trainingQuestionSchema.parse({
          id: question.id,
          position: index + 1,
          content: editableQuestion(question),
        }),
      );
    });
  }

  async add(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    input: SaveTrainingQuestion,
  ): Promise<string> {
    return this.change(viewer, meta, target, 'question_add', async (tx, row) => {
      const last = await tx.hrTrainingQuestion.aggregate({
        where: { trainingId: row.id, deletedAt: null },
        _max: { position: true },
      });
      const question = await tx.hrTrainingQuestion.create({
        data: {
          ...questionData(input),
          tenantId: row.tenantId,
          trainingId: row.id,
          position: (last._max.position ?? 0) + 1,
        },
      });
      return { result: question.id, changes: { question_id: question.id, kind: input.kind } };
    });
  }

  async update(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    questionId: string,
    input: SaveTrainingQuestion,
  ): Promise<void> {
    await this.change(viewer, meta, target, 'question_update', async (tx, row) => {
      await requireQuestion(tx, row.id, questionId);
      await tx.hrTrainingQuestion.update({ where: { id: questionId }, data: questionData(input) });
      return { result: null, changes: { question_id: questionId, kind: input.kind } };
    });
  }

  async remove(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    questionId: string,
  ): Promise<void> {
    await this.change(viewer, meta, target, 'question_remove', async (tx, row, at) => {
      await requireQuestion(tx, row.id, questionId);
      await tx.hrTrainingQuestion.update({ where: { id: questionId }, data: { deletedAt: at } });
      return { result: null, changes: { question_id: questionId } };
    });
  }

  async order(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    ids: readonly string[],
  ): Promise<void> {
    await this.change(viewer, meta, target, 'question_order', async (tx, row) => {
      const current = new Set((await quizQuestions(tx, row.id)).map(({ id }) => id));
      const isSame = ids.length === current.size && new Set(ids).size === ids.length;
      if (!isSame || ids.some((id) => !current.has(id))) {
        throw hrInvalid('El orden debe traer todas las preguntas, una sola vez cada una.');
      }
      for (const [index, id] of ids.entries()) {
        await tx.hrTrainingQuestion.update({ where: { id }, data: { position: index + 1 } });
      }
      return { result: null, changes: { questions: ids.length } };
    });
  }

  /** Todo cambio del cuestionario sube la versión de la capacitación y queda en la auditoría. */
  private async change<T>(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    action: string,
    work: (
      tx: TenantTransaction,
      row: InternalRow,
      at: Date,
    ) => Promise<{ readonly result: T; readonly changes: Prisma.InputJsonObject }>,
  ): Promise<T> {
    const actor = { ...viewer.principal, at: this.clock.now(), meta };
    return asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await requireManaged(tx, loader, target);
      if (row.stage !== 'draft' || row.status === 'cancelled') {
        throw hrConflict('El cuestionario solo cambia mientras la capacitación es un borrador.');
      }
      const { result, changes } = await work(tx, row, actor.at);
      await saveRow(tx, row, {});
      await auditHr(tx, actor, {
        action: `hr.internal_training.${action}`,
        entityType: 'hr_training',
        entityId: row.id,
        changes: { code: row.code, ...changes },
      });
      return result;
    });
  }
}
