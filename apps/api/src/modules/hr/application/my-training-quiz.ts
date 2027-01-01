import { Inject, Injectable } from '@nestjs/common';
import {
  ownTrainingQuizSchema,
  trainingAttemptSchema,
  type OwnTrainingQuiz,
  type SaveTrainingAnswers,
  type TrainingAttempt,
} from '@arza/contracts';

import type { HrTrainingAttempt } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  answeredCount,
  readAnswer,
  showQuiz,
  shownQuestions,
  totalPoints,
  type StoredAnswers,
} from '../domain/quiz-grading.js';
import type { QuizQuestion } from '../domain/quiz-question.js';
import { attemptsLeft, quizReady } from '../domain/training-progress.js';
import {
  auditHr,
  hrConflict,
  hrInvalid,
  hrNotFound,
  requireOwnEmployee,
  type HrActor,
} from './hr-support.js';
import { assertOpen, isOpen, lockTraining } from './internal-training-support.js';
import { receivedTraining, type Received } from './my-internal-trainings.js';
import { orgSnapshot } from './training-audience.js';
import {
  attemptedOf,
  attemptsOf,
  finishAttempt,
  QUIZ_RANDOM,
  quizQuestions,
  resultOf,
  settleAttempts,
} from './training-quiz-support.js';

// Responder el cuestionario (B53). La persona sale siempre de la sesión. El tiempo lo mide el
// servidor y lo respondido queda guardado: si se cae la señal, sigue donde iba. Nada de lo que sale
// de aquí trae las respuestas correctas antes de que correspondan (A4).

interface Quiz extends Received {
  readonly tx: TenantTransaction;
  readonly actor: HrActor;
  readonly employeeId: string;
  readonly questions: readonly QuizQuestion[];
  readonly attempts: readonly HrTrainingAttempt[];
}

/** Quien aprobó ve las correctas enseguida; los demás, cuando la capacitación cierra (A4). */
function isRevealed({ row, progress }: Received): boolean {
  if (!row.showAnswers || row.status === 'cancelled') return false;
  return progress.approvedAt !== null || row.stage === 'closed';
}

function left({ row, attempts }: Quiz): number | null {
  const extra = row.attendance[0]?.extraAttempts ?? 0;
  return attemptsLeft(row.maxAttempts, extra, attempts.length);
}

function isReady({ row, progress }: Received): boolean {
  const materials = row.materials.map(({ id }) => id);
  return (
    isOpen(row) && progress.approvedAt === null && quizReady(row.modality, materials, progress)
  );
}

function secondsLeft({ submittedAt, expiresAt }: HrTrainingAttempt, at: Date): number | null {
  if (submittedAt !== null || expiresAt === null) return null;
  return Math.max(0, Math.ceil((expiresAt.getTime() - at.getTime()) / 1000));
}

function attemptView(quiz: Quiz, attempt: HrTrainingAttempt): TrainingAttempt {
  const { order, answers } = attemptedOf(attempt);
  const { row, questions, attempts } = quiz;
  return trainingAttemptSchema.parse({
    id: attempt.id,
    number: attempts.findIndex(({ id }) => id === attempt.id) + 1,
    started_at: attempt.startedAt.toISOString(),
    expires_at: attempt.expiresAt?.toISOString() ?? null,
    seconds_left: secondsLeft(attempt, quiz.actor.at),
    answered: answeredCount(answers),
    questions: attempt.submittedAt === null ? shownQuestions(questions, order, answers) : [],
    result: resultOf(row, questions, attempt, isRevealed(quiz)),
  });
}

/** Suma lo que llega a lo ya guardado, pregunta por pregunta. */
function merged(quiz: Quiz, attempt: HrTrainingAttempt, input: SaveTrainingAnswers): StoredAnswers {
  const { order, answers } = attemptedOf(attempt);
  const next: Record<string, (string | null)[]> = { ...answers };
  for (const { question_id, selected } of input.answers) {
    const answer = readAnswer(
      quiz.questions.find(({ id }) => id === question_id),
      order.find((shown) => shown.question_id === question_id),
      selected,
    );
    if (answer === null) throw hrInvalid('Alguna respuesta no es de este cuestionario.');
    next[question_id] = answer;
  }
  return next;
}

function attemptOf({ attempts }: Quiz, id: string): HrTrainingAttempt {
  const attempt = attempts.find((one) => one.id === id);
  if (attempt === undefined) throw hrNotFound('El intento no existe.');
  return attempt;
}

@Injectable()
export class MyTrainingQuiz {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async summary(principal: Principal, meta: RequestMeta, id: string): Promise<OwnTrainingQuiz> {
    return this.within(principal, meta, id, async (quiz) => {
      const { row, questions, attempts } = quiz;
      const open = attempts.find(({ submittedAt }) => submittedAt === null);
      const remaining = left(quiz);
      return Promise.resolve(
        ownTrainingQuizSchema.parse({
          questions: questions.length,
          rules: {
            pass_score: row.passScore,
            max_attempts: row.maxAttempts,
            time_limit_minutes: row.timeLimitMinutes,
          },
          attempts_left: remaining,
          can_start: open === undefined && remaining !== 0 && isReady(quiz),
          open_attempt_id: open?.id ?? null,
          attempts: attempts.flatMap((attempt, index) => {
            const result = resultOf(row, questions, attempt, false);
            if (result === null) return [];
            const { score, passed, submitted_at } = result;
            return [{ id: attempt.id, number: index + 1, score, passed, submitted_at }];
          }),
        }),
      );
    });
  }

  async attempt(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    attemptId: string,
  ): Promise<TrainingAttempt> {
    return this.within(principal, meta, id, async (quiz) =>
      Promise.resolve(attemptView(quiz, attemptOf(quiz, attemptId))),
    );
  }

  /** Empieza un intento. Si ya tiene uno abierto, devuelve ese: pedirlo dos veces no gasta dos. */
  async start(principal: Principal, meta: RequestMeta, id: string): Promise<TrainingAttempt> {
    return this.within(principal, meta, id, async (quiz) => {
      const { tx, row, questions, attempts, actor, employeeId } = quiz;
      assertOpen(row);
      const open = attempts.find(({ submittedAt }) => submittedAt === null);
      if (open !== undefined) return attemptView(quiz, open);
      if (quiz.progress.approvedAt !== null) throw hrConflict('Ya aprobó esta capacitación.');
      if (!isReady(quiz)) {
        throw hrConflict(
          row.modality === 'scheduled'
            ? 'El cuestionario se activa cuando registren su asistencia.'
            : 'Abra todo el material para responder el cuestionario.',
        );
      }
      if (left(quiz) === 0) throw hrConflict('Ya usó todos los intentos.');
      const minutes = row.timeLimitMinutes;
      const attempt = await tx.hrTrainingAttempt.create({
        data: {
          tenantId: row.tenantId,
          trainingId: row.id,
          employeeId,
          startedAt: actor.at,
          expiresAt: minutes === null ? null : new Date(actor.at.getTime() + minutes * 60_000),
          shownOrder: showQuiz(questions, row.shuffle, QUIZ_RANDOM),
          totalPoints: totalPoints(questions),
        },
      });
      await this.audit(quiz, 'attempt_start', attempt.id);
      return attemptView({ ...quiz, attempts: [...attempts, attempt] }, attempt);
    });
  }

  /** Guarda lo respondido. Si ya se acabó el tiempo, devuelve el resultado y no cambia nada. */
  async save(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly attemptId: string },
    input: SaveTrainingAnswers,
  ): Promise<TrainingAttempt> {
    return this.within(principal, meta, target.id, async (quiz) => {
      const attempt = attemptOf(quiz, target.attemptId);
      if (attempt.submittedAt !== null) return attemptView(quiz, attempt);
      const saved = await this.store(quiz, attempt, input);
      await this.audit(quiz, 'attempt_save', attempt.id);
      return attemptView(quiz, saved);
    });
  }

  /** Envía y califica. Enviarlo otra vez devuelve el mismo resultado. */
  async submit(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly attemptId: string },
    input: SaveTrainingAnswers,
  ): Promise<TrainingAttempt> {
    return this.within(principal, meta, target.id, async (quiz) => {
      const { tx, row, questions, actor } = quiz;
      const attempt = attemptOf(quiz, target.attemptId);
      if (attempt.submittedAt !== null) return attemptView(quiz, attempt);
      const saved = await this.store(quiz, attempt, input);
      const finished = await finishAttempt(tx, row, questions, saved, actor.at);
      await this.audit(quiz, 'attempt_submit', attempt.id);
      const passed = (finished.score ?? 0) >= (row.passScore ?? 100);
      const progress = passed ? { ...quiz.progress, approvedAt: actor.at } : quiz.progress;
      return attemptView({ ...quiz, progress }, finished);
    });
  }

  private async store(
    quiz: Quiz,
    attempt: HrTrainingAttempt,
    input: SaveTrainingAnswers,
  ): Promise<HrTrainingAttempt> {
    return quiz.tx.hrTrainingAttempt.update({
      where: { id: attempt.id },
      data: { answers: merged(quiz, attempt, input) },
    });
  }

  /** Por turnos y con los intentos vencidos ya calificados. */
  private async within<T>(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    work: (quiz: Quiz) => Promise<T>,
  ): Promise<T> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const own = await requireOwnEmployee(tx, principal.userId);
      await lockTraining(tx, id);
      const org = await orgSnapshot(tx);
      const { row } = await receivedTraining(tx, org, own, id);
      await settleAttempts(tx, row, actor.at, { employeeId: own.id });
      return work({
        ...(await receivedTraining(tx, org, own, id)),
        tx,
        actor,
        employeeId: own.id,
        questions: await quizQuestions(tx, id),
        attempts: await attemptsOf(tx, id, own.id),
      });
    });
  }

  private async audit(
    { tx, actor, row }: Quiz,
    action: 'attempt_start' | 'attempt_save' | 'attempt_submit',
    attemptId: string,
  ): Promise<void> {
    await auditHr(tx, actor, {
      action: `hr.internal_training.${action}`,
      entityType: 'hr_training',
      entityId: row.id,
      changes: { code: row.code, attempt_id: attemptId },
    });
  }
}
