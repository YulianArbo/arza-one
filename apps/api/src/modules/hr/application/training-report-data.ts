import { trainingReportSchema, type TrainingAudience, type TrainingReport } from '@arza/contracts';

import type { HrTrainingAttempt } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { correctIds } from '../domain/quiz-grading.js';
import { progressOf } from '../domain/training-progress.js';
import { questionAdherence, reportResults } from '../domain/training-report.js';
import { refOf, userRefs } from './hr-support.js';
import { isOpen, participantsOf, scopeOf, type InternalRow } from './internal-training-support.js';
import { commonTrainingView, profilesOf } from './internal-training-views.js';
import { areaNameOf, type OrgSnapshot } from './training-audience.js';
import { attemptedOf, attemptsOf, quizQuestions } from './training-quiz-support.js';

// Informe de una capacitación interna (B53): se arma una sola vez aquí, y de ahí salen la pantalla,
// el PDF y el Excel. Al cerrarla se guarda tal cual; desde entonces se lee lo guardado.

const AUDIENCE_TEXT: Record<Exclude<TrainingAudience, 'area'>, string> = {
  direct: 'Equipo directo',
  team: 'Todo el equipo',
  people: 'Personas escogidas',
  company: 'Toda la compañía',
};

function audienceText(org: OrgSnapshot, row: InternalRow): string {
  const { audience, areaId } = scopeOf(row);
  return audience === 'area' ? `Área: ${areaNameOf(org, areaId)}` : AUDIENCE_TEXT[audience];
}

/** El último intento enviado de cada persona. */
function lastAttempts(attempts: readonly HrTrainingAttempt[]): Map<string, HrTrainingAttempt> {
  return new Map(attempts.map((attempt) => [attempt.employeeId, attempt]));
}

interface ReportMoment {
  readonly at: Date;
  /** Quién la cierra, si el informe queda definitivo. */
  readonly closedBy: string | null;
}

async function peopleOf(
  tx: TenantTransaction,
  org: OrgSnapshot,
  row: InternalRow,
  attempts: readonly HrTrainingAttempt[],
  open: boolean,
): Promise<TrainingReport['people']> {
  const participants = participantsOf(org, row);
  const ids = participants.map(({ employeeId }) => employeeId);
  const profileOf = await profilesOf(tx, org, ids);
  const last = lastAttempts(attempts);
  return participants
    .map((one) => {
      const { employee, position, area } = profileOf(one.employeeId);
      return {
        employee_id: one.employeeId,
        name: employee.name,
        position,
        area,
        attended: one.attended,
        last_answer_at: last.get(one.employeeId)?.submittedAt?.toISOString() ?? null,
        attempts: attempts.filter(({ employeeId }) => employeeId === one.employeeId).length,
        score: one.bestScore,
        status: progressOf(one, open),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Lo que sale de las respuestas: resultados, adherencia por pregunta y soportes. */
async function figuresFor(
  tx: TenantTransaction,
  row: InternalRow,
  people: TrainingReport['people'],
  submitted: readonly HrTrainingAttempt[],
): Promise<Pick<TrainingReport, 'results' | 'questions' | 'supports'>> {
  const reported = new Set(people.map(({ employee_id }) => employee_id));
  const attempts = submitted.filter(({ employeeId }) => reported.has(employeeId));
  const questions = await quizQuestions(tx, row.id);
  const rights = [...lastAttempts(attempts).values()].map((one) =>
    correctIds(questions, attemptedOf(one)),
  );
  return {
    results: reportResults(
      people.map((one) => ({ ...one, isApproved: one.status === 'approved' })),
      row.adherenceGoal ?? 0,
      row.modality === 'scheduled',
    ),
    questions: questionAdherence(questions, rights),
    supports: {
      materials: row.materials.map(({ title }) => title),
      has_evidence: row.evidenceFileId !== null,
      submitted_attempts: attempts.length,
    },
  };
}

/** El informe con las cifras de este momento. */
export async function buildReport(
  tx: TenantTransaction,
  org: OrgSnapshot,
  row: InternalRow,
  { at, closedBy }: ReportMoment,
): Promise<TrainingReport> {
  const isFinal = closedBy !== null;
  const submitted = (await attemptsOf(tx, row.id)).filter((one) => one.submittedAt !== null);
  const people = await peopleOf(tx, org, row, submitted, isOpen(row) && !isFinal);
  const users = await userRefs(tx, [row.ownerId, closedBy]);
  return trainingReportSchema.parse({
    status: isFinal ? 'final' : 'provisional',
    generated_at: at.toISOString(),
    training: {
      ...commonTrainingView(org, row, users),
      ...(isFinal ? { stage: 'closed' } : {}),
      audience_text: audienceText(org, row),
      counts_for_sst: row.countsForSst,
    },
    people,
    ...(await figuresFor(tx, row, people, submitted)),
    observations: row.observations,
    prepared_by: refOf(users, row.ownerId)?.name ?? 'Persona',
    closed_by: refOf(users, closedBy)?.name ?? null,
  });
}

/** El definitivo que quedó guardado al cerrar, o el provisional con las cifras de hoy. */
export async function reportOf(
  tx: TenantTransaction,
  org: OrgSnapshot,
  row: InternalRow,
  at: Date,
): Promise<TrainingReport> {
  if (row.finalFigures !== null) return trainingReportSchema.parse(row.finalFigures);
  return buildReport(tx, org, row, { at, closedBy: null });
}
