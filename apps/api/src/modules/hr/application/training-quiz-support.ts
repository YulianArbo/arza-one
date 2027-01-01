import { randomInt, randomUUID } from 'node:crypto';

import { trainingQuestionKindSchema, type AttemptResult } from '@arza/contracts';

import type { HrTrainingAttempt, HrTrainingQuestion } from '../../../generated/prisma/client.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  gradeQuiz,
  reviewOf,
  shownOrderSchema,
  storedAnswersSchema,
  type Attempted,
  type QuizRandom,
} from '../domain/quiz-grading.js';
import {
  storedAnswerSchema,
  storedOptionsSchema,
  type QuizQuestion,
} from '../domain/quiz-question.js';
import { ensureParticipant } from './internal-training-participants.js';

// Lo común del cuestionario de las capacitaciones internas (B53): leerlo, calificar un intento y
// cerrar los que se quedaron sin tiempo. La nota la pone siempre el servidor.

export const QUIZ_RANDOM: QuizRandom = { below: (limit) => randomInt(limit), key: randomUUID };

/** Lo que hace falta de la capacitación para calificar. */
export interface GradedTraining {
  readonly id: string;
  readonly tenantId: string;
  readonly code: string;
  readonly passScore: number | null;
}

function quizQuestionOf(row: HrTrainingQuestion): QuizQuestion {
  return {
    id: row.id,
    kind: trainingQuestionKindSchema.parse(row.kind),
    prompt: row.prompt,
    points: row.points,
    explanation: row.explanation,
    options: storedOptionsSchema.parse(row.options),
    answer: storedAnswerSchema.parse(row.answer),
  };
}

export async function quizQuestions(
  tx: TenantTransaction,
  trainingId: string,
): Promise<QuizQuestion[]> {
  const rows = await tx.hrTrainingQuestion.findMany({
    where: { trainingId, deletedAt: null },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  });
  return rows.map(quizQuestionOf);
}

export function attemptedOf(row: Pick<HrTrainingAttempt, 'shownOrder' | 'answers'>): Attempted {
  return {
    order: shownOrderSchema.parse(row.shownOrder),
    answers: storedAnswersSchema.parse(row.answers),
  };
}

/** Intentos de una persona, o de todas, en orden. */
export async function attemptsOf(
  tx: TenantTransaction,
  trainingId: string,
  employeeId?: string,
): Promise<HrTrainingAttempt[]> {
  return tx.hrTrainingAttempt.findMany({
    where: {
      trainingId,
      deletedAt: null,
      ...(employeeId === undefined ? {} : { employeeId }),
    },
    orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
  });
}

/** Califica y cierra un intento. Cuenta la mejor nota; la aprobación queda con su fecha y hora. */
export async function finishAttempt(
  tx: TenantTransaction,
  training: GradedTraining,
  questions: readonly QuizQuestion[],
  attempt: HrTrainingAttempt,
  at: Date,
): Promise<HrTrainingAttempt> {
  const { earned, score } = gradeQuiz(questions, attemptedOf(attempt));
  const data = { submittedAt: at, earnedPoints: earned, score };
  const finished = await tx.hrTrainingAttempt.update({
    where: { id: attempt.id, submittedAt: null },
    data,
  });
  const person = { trainingId: training.id, employeeId: attempt.employeeId };
  await ensureParticipant(tx, training, attempt.employeeId);
  const saved = await tx.hrTrainingAttendance.findFirstOrThrow({ where: person });
  const passed = score >= (training.passScore ?? 100);
  await tx.hrTrainingAttendance.update({
    where: { id: saved.id },
    data: {
      bestScore: Math.max(saved.bestScore ?? 0, score),
      ...(passed && saved.approvedAt === null ? { approvedAt: at } : {}),
    },
  });
  return finished;
}

/**
 * Cierra intentos abiertos con lo que tengan respondido: los que se quedaron sin tiempo o, al
 * cerrar la capacitación, todos. Lo hace el sistema y así queda en la auditoría.
 */
export async function settleAttempts(
  tx: TenantTransaction,
  training: GradedTraining,
  at: Date,
  which: { readonly employeeId?: string; readonly all?: boolean } = {},
): Promise<number> {
  const open = await tx.hrTrainingAttempt.findMany({
    where: {
      trainingId: training.id,
      submittedAt: null,
      deletedAt: null,
      ...(which.employeeId === undefined ? {} : { employeeId: which.employeeId }),
      ...(which.all === true ? {} : { expiresAt: { lte: at } }),
    },
  });
  if (open.length === 0) return 0;
  const questions = await quizQuestions(tx, training.id);
  for (const attempt of open) {
    const isLate = attempt.expiresAt !== null && attempt.expiresAt <= at;
    const ended = isLate ? (attempt.expiresAt ?? at) : at;
    await finishAttempt(tx, training, questions, attempt, ended);
    await recordAuditEvent(tx, {
      tenantId: training.tenantId,
      occurredAt: at,
      actor: { kind: 'system' },
      action: 'hr.internal_training.attempt_settle',
      entityType: 'hr_training',
      entityId: training.id,
      result: 'success',
      changes: { code: training.code, attempt_id: attempt.id, timed_out: isLate },
      meta: null,
    });
  }
  return open.length;
}

/** El resultado de un intento enviado; con las correctas solo si ya se pueden mostrar. */
export function resultOf(
  training: Pick<GradedTraining, 'passScore'>,
  questions: readonly QuizQuestion[],
  attempt: HrTrainingAttempt,
  isRevealed: boolean,
): AttemptResult | null {
  const { submittedAt, score, earnedPoints, totalPoints } = attempt;
  if (submittedAt === null || score === null || earnedPoints === null) return null;
  return {
    score,
    earned_points: earnedPoints,
    total_points: totalPoints,
    passed: score >= (training.passScore ?? 100),
    submitted_at: submittedAt.toISOString(),
    review: reviewOf(questions, attemptedOf(attempt), isRevealed),
  };
}
