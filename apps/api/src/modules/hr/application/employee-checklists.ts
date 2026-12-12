import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  HR_ERROR_CODES,
  type CompleteOnboardingTask,
  type DownloadLinkResponse,
} from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate } from '../../core/index.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { assertTaskSupport } from './onboarding-support.js';

interface ChecklistActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
  readonly meta: RequestMeta;
}

interface TaskTarget {
  readonly employeeId: string;
  readonly taskId: string;
  readonly version: number;
}

interface TaskRow {
  readonly id: string;
  readonly kind: string;
  readonly version: number;
  readonly doneOn: Date | null;
}

function taskScope(tenantId: string, target: TaskTarget) {
  return {
    tenantId,
    id: target.taskId,
    employeeId: target.employeeId,
    deletedAt: null,
    employee: { deletedAt: null },
  };
}

async function requireTask(
  tx: TenantTransaction,
  scope: ReturnType<typeof taskScope>,
): Promise<TaskRow> {
  const task = await tx.hrOnboardingTask.findFirst({ where: scope });
  if (task === null) {
    throw new AppError(
      HttpStatus.NOT_FOUND,
      HR_ERROR_CODES.recordNotFound,
      'La tarea de inducción no existe.',
    );
  }
  return task;
}

function assertPendingTask(task: TaskRow): void {
  if (task.doneOn === null) return;
  throw new AppError(HttpStatus.CONFLICT, HR_ERROR_CODES.statusInvalid, 'La tarea ya se completó.');
}

function assertRealizedDate(doneOn: string, at: Date): void {
  if (doneOn <= bogotaToday(at)) return;
  throw new AppError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    HR_ERROR_CODES.recordInvalid,
    'La fecha de realización no puede ser futura.',
  );
}

async function storeTaskCompletion(
  tx: TenantTransaction,
  actor: ChecklistActor,
  scope: ReturnType<typeof taskScope>,
  target: TaskTarget,
  task: TaskRow,
  input: CompleteOnboardingTask,
): Promise<void> {
  const updated = await tx.hrOnboardingTask.updateMany({
    where: { ...scope, version: target.version, doneOn: null },
    data: {
      doneOn: fromCalendarDate(input.done_on),
      doneBy: actor.userId,
      note: input.note,
      supportFileId: input.support_file_id,
    },
  });
  if (updated.count !== 1) throw versionConflict();
  await recordAuditEvent(tx, {
    tenantId: actor.tenantId,
    occurredAt: actor.at,
    actor: { kind: 'user', id: actor.userId },
    action: 'hr.onboarding.complete',
    entityType: 'hr_employee',
    entityId: target.employeeId,
    result: 'success',
    changes: {
      task_id: task.id,
      kind: task.kind,
      done_on: input.done_on,
      with_support: input.support_file_id !== null,
    },
    meta: actor.meta,
  });
}

@Injectable()
export class EmployeeChecklists {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  /** Soporte con el que se completó una tarea de inducción (decisión 61). */
  async taskSupportLink(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly taskId: string },
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const task = await tx.hrOnboardingTask.findFirst({
        where: {
          id: target.taskId,
          employeeId: target.employeeId,
          deletedAt: null,
          employee: { deletedAt: null },
        },
        select: { supportFileId: true },
      });
      const fileId = task?.supportFileId ?? null;
      if (fileId === null) {
        throw new AppError(
          HttpStatus.NOT_FOUND,
          HR_ERROR_CODES.recordNotFound,
          'La tarea no tiene un soporte para abrir.',
        );
      }
      return this.links.issue(tx, principal, fileId, meta);
    });
  }

  /** Soporte de un ítem de la historia laboral; la ruta exige el permiso de verla. */
  async supportLink(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly item: string },
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const entry = await tx.hrFileChecklistItem.findFirst({
        where: { ...target, deletedAt: null, employee: { deletedAt: null } },
        select: { documentId: true },
      });
      const fileId = entry?.documentId ?? null;
      if (fileId === null) {
        throw new AppError(
          HttpStatus.NOT_FOUND,
          HR_ERROR_CODES.recordNotFound,
          'El ítem no tiene un soporte para abrir.',
        );
      }
      return this.links.issue(tx, principal, fileId, meta);
    });
  }

  async completeTask(
    principal: Principal,
    meta: RequestMeta,
    target: TaskTarget,
    input: CompleteOnboardingTask,
  ): Promise<void> {
    const actor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const scope = taskScope(actor.tenantId, target);
      const task = await requireTask(tx, scope);
      if (task.version !== target.version) throw versionConflict();
      assertPendingTask(task);
      assertRealizedDate(input.done_on, actor.at);
      const support = { kind: task.kind, supportFileId: input.support_file_id };
      await assertTaskSupport(tx, principal, support);
      await storeTaskCompletion(tx, actor, scope, target, task, input);
    });
  }
}
