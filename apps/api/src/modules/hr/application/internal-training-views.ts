import {
  internalTrainingDetailSchema,
  internalTrainingSchema,
  type HrRef,
  type InternalTraining,
  type InternalTrainingDetail,
  type QuizRules,
} from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, toCalendarDate } from '../../core/index.js';
import { attachedFiles } from '../../doc/index.js';
import { progressOf } from '../domain/training-progress.js';
import { employeeRefsById, refOf, userRefs } from './hr-support.js';
import { needsAttempt } from './internal-training-attempts.js';
import {
  figuresOf,
  isManagedBy,
  isOpen,
  participantsOf,
  type InternalRow,
} from './internal-training-support.js';
import { areaOf, positionNameOf, type Loader, type OrgSnapshot } from './training-audience.js';
import { attemptsOf } from './training-quiz-support.js';

// Cómo se muestran las capacitaciones internas (B53) a quien las carga y a Talento humano.

const calendar = (date: Date | null) => (date === null ? null : toCalendarDate(date));

/** Lo que ven todos: quien la carga y quien la recibe. */
export function commonTrainingView(
  org: OrgSnapshot,
  row: InternalRow,
  owners: ReadonlyMap<string, HrRef>,
): Record<string, unknown> {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    objective: row.description,
    hours: Number(row.hours),
    modality: row.modality,
    due_on: calendar(row.dueOn),
    scheduled_on: row.modality === 'scheduled' ? calendar(row.scheduledOn) : null,
    start_time: row.startTime,
    place: row.place,
    meeting_url: row.meetingUrl,
    mandatory: row.mandatory,
    stage: row.status === 'cancelled' ? 'cancelled' : row.stage,
    owner: refOf(owners, row.ownerId),
    owner_position: positionNameOf(org, row.ownerPositionId),
  };
}

export function quizRulesOf(row: InternalRow): QuizRules {
  return {
    pass_score: row.passScore ?? 0,
    max_attempts: row.maxAttempts,
    time_limit_minutes: row.timeLimitMinutes,
    shuffle: row.shuffle,
    show_answers: row.showAnswers,
    adherence_goal: row.adherenceGoal ?? 0,
  };
}

function managedView(
  org: OrgSnapshot,
  loader: Loader,
  row: InternalRow,
  owners: ReadonlyMap<string, HrRef>,
) {
  const area = org.units.find(({ id }) => id === row.areaId);
  return {
    ...commonTrainingView(org, row, owners),
    audience: row.audience,
    area: row.areaId === null ? null : { id: row.areaId, name: area?.name ?? 'Área' },
    counts_for_sst: row.countsForSst,
    is_owner: isManagedBy(row, loader),
    questions: row._count.questions,
    has_evidence: row.evidenceFileId !== null,
    cancel_reason: row.cancelReason,
    last_reminded_on: row.lastReminderAt === null ? null : bogotaToday(row.lastReminderAt),
    figures: figuresOf(participantsOf(org, row)),
    version: row.version,
  };
}

export async function trainingList(
  tx: TenantTransaction,
  org: OrgSnapshot,
  loader: Loader,
  rows: readonly InternalRow[],
): Promise<InternalTraining[]> {
  const owners = await userRefs(
    tx,
    rows.map(({ ownerId }) => ownerId),
  );
  return rows.map((row) => internalTrainingSchema.parse(managedView(org, loader, row, owners)));
}

async function materialViews(tx: TenantTransaction, row: InternalRow) {
  const files = await attachedFiles(
    tx,
    row.materials.flatMap(({ fileId }) => (fileId === null ? [] : [fileId])),
  );
  return row.materials.map(({ id, title, fileId, url, version }) => ({
    id,
    title,
    kind: fileId === null ? 'link' : 'file',
    mime_type: files.get(fileId ?? '')?.mime_type ?? null,
    url,
    version,
  }));
}

export interface Profile {
  readonly employee: HrRef;
  readonly position: string;
  readonly area: string;
}

/** Nombre, cargo y área de cada persona, también de quien ya se retiró. */
export async function profilesOf(
  tx: TenantTransaction,
  org: OrgSnapshot,
  ids: readonly string[],
): Promise<(id: string) => Profile> {
  const names = await employeeRefsById(tx, ids);
  const employees = await tx.hrEmployee.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, positionId: true },
  });
  const positions = new Map(employees.map(({ id, positionId }) => [id, positionId]));
  return (id) => {
    const positionId = positions.get(id) ?? '';
    return {
      employee: names.get(id) ?? { id, name: 'Colaborador' },
      position: positionNameOf(org, positionId) ?? 'Sin cargo',
      area: areaOf(org, positionId).name,
    };
  };
}

async function peopleViews(tx: TenantTransaction, org: OrgSnapshot, row: InternalRow) {
  const participants = participantsOf(org, row);
  const profileOf = await profilesOf(
    tx,
    org,
    participants.map(({ employeeId }) => employeeId),
  );
  const attempts = await attemptsOf(tx, row.id);
  const current = new Set(row.materials.map(({ id }) => id));
  return participants.map((one) => {
    const own = attempts.filter(({ employeeId }) => employeeId === one.employeeId);
    return {
      ...profileOf(one.employeeId),
      attended: one.attended,
      opened_materials: one.openedMaterialIds.filter((id) => current.has(id)).length,
      attempts: own.filter(({ submittedAt }) => submittedAt !== null).length,
      can_grant_attempt: needsAttempt(row, one.employeeId, own),
      status: progressOf(one, row.stage === 'draft' || isOpen(row)),
      score: one.bestScore,
      approved_at: one.approvedAt?.toISOString() ?? null,
    };
  });
}

export async function trainingDetail(
  tx: TenantTransaction,
  org: OrgSnapshot,
  loader: Loader,
  row: InternalRow,
): Promise<InternalTrainingDetail> {
  const owners = await userRefs(tx, [row.ownerId]);
  return internalTrainingDetailSchema.parse({
    ...managedView(org, loader, row, owners),
    employee_ids: row.audienceEmployeeIds,
    quiz: quizRulesOf(row),
    materials: await materialViews(tx, row),
    people: await peopleViews(tx, org, row),
  });
}
