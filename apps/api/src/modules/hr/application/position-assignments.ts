import { Inject, Injectable } from '@nestjs/common';
import type {
  AssignPosition,
  EndPosition,
  PendingPositionReview,
  PositionHistory,
} from '@arza/contracts';

import type { HrPositionAssignment, HrPositionReview } from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, positionsById, toCalendarDate } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { recordNotFound } from './hiring-errors.js';
import { requireActiveEmployee } from './hr-support.js';
import {
  closeAssignment,
  confirmOpenReview,
  lockEmployee,
  newAssignment,
  openAssignments,
  replacePrimary,
} from './position-changes.js';
import {
  assertAssignablePosition,
  auditPosition,
  createAssignment,
  positionConflict,
  positionInvalid,
  type PositionActor,
} from './position-records.js';

interface Viewer {
  readonly principal: Principal;
  readonly ability: AppAbility;
}

interface Target {
  readonly id: string;
  readonly version: number;
}

function isCurrent(row: HrPositionAssignment, today: string): boolean {
  return (
    toCalendarDate(row.startsOn) <= today &&
    (row.endsOn === null || toCalendarDate(row.endsOn) >= today)
  );
}

/** Cargos del colaborador con su historial (B51, E1). La ficha manda sobre el cargo. */
@Injectable()
export class PositionAssignments {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Historial de cargos; el colaborador sin permiso amplio solo ve el suyo. */
  async history(viewer: Viewer, employeeId: string): Promise<PositionHistory> {
    const broad = hasUnconditionalPermission(viewer.ability, 'hr.employee.read');
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await tx.hrEmployee.findFirst({
        where: {
          id: employeeId,
          deletedAt: null,
          ...(broad ? {} : { userId: viewer.principal.userId }),
        },
        select: { id: true },
      });
      if (employee === null) throw recordNotFound();
      const rows = await tx.hrPositionAssignment.findMany({
        where: { employeeId, deletedAt: null },
        orderBy: [{ startsOn: 'desc' }, { kind: 'asc' }, { id: 'asc' }],
      });
      const review = broad
        ? await tx.hrPositionReview.findFirst({
            where: { employeeId, status: 'open', deletedAt: null },
          })
        : null;
      return historyView(tx, rows, review, today);
    });
  }

  /** Asigna un cargo. El principal reemplaza al vigente desde la fecha y pasa a la cuenta. */
  async assign(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    input: AssignPosition,
  ): Promise<string> {
    const actor = this.actor(principal, meta);
    const today = bogotaToday(actor.at);
    return this.database.withTenant(principal, async (tx) => {
      await lockEmployee(tx, actor.tenantId, target.id);
      const employee = await requireActiveEmployee(tx, target.id);
      if (employee.version !== target.version) throw versionConflict();
      if (input.starts_on > today || input.starts_on < toCalendarDate(employee.hireDate)) {
        throw positionInvalid('La fecha de inicio debe estar entre el ingreso y hoy.');
      }
      await assertAssignablePosition(tx, input.position_id);
      const open = await openAssignments(tx, employee.id);
      if (open.some(({ positionId }) => positionId === input.position_id)) {
        throw positionConflict('La persona ya ocupa ese cargo.');
      }
      if (input.kind === 'additional') {
        return createAssignment(tx, actor, { ...newAssignment(employee.id, input) });
      }
      return replacePrimary(tx, actor, employee, open, input);
    });
  }

  /** Termina un cargo adicional. */
  async end(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly id: string; readonly version: number },
    input: EndPosition,
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    const today = bogotaToday(actor.at);
    await this.database.withTenant(principal, async (tx) => {
      await lockEmployee(tx, actor.tenantId, target.employeeId);
      await requireActiveEmployee(tx, target.employeeId);
      const row = await tx.hrPositionAssignment.findFirst({
        where: { id: target.id, employeeId: target.employeeId, deletedAt: null },
      });
      if (row === null) throw recordNotFound();
      if (row.version !== target.version) throw versionConflict();
      if (row.kind !== 'additional' || row.endsOn !== null) {
        throw positionConflict(
          'Solo se termina un cargo adicional vigente. El principal cambia al asignar otro.',
        );
      }
      if (input.ends_on < toCalendarDate(row.startsOn) || input.ends_on > today) {
        throw positionInvalid('La fecha de terminación debe estar entre el inicio y hoy.');
      }
      await closeAssignment(tx, row, input.ends_on, input.reason, target.version);
      await auditPosition(tx, actor, 'hr.position.end', target.employeeId, {
        assignment_id: row.id,
        ends_on: input.ends_on,
      });
    });
  }

  /** Confirma el cargo de la ficha que la migración dejó por revisar. */
  async confirmReview(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly version: number },
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const review = await tx.hrPositionReview.findFirst({
        where: { employeeId: target.employeeId, status: 'open', deletedAt: null },
      });
      if (review === null) throw recordNotFound();
      if (review.version !== target.version) throw versionConflict();
      await confirmOpenReview(tx, actor, target.employeeId);
    });
  }

  /** Fichas con el cargo por confirmar después de la migración. */
  async pendingReviews(principal: Principal): Promise<PendingPositionReview[]> {
    return this.database.withTenant(principal, async (tx) => {
      const reviews = await tx.hrPositionReview.findMany({
        where: { status: 'open', deletedAt: null },
        include: { employee: { select: { id: true, partyId: true, positionId: true } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      const people = await candidateParties(
        tx,
        reviews.map(({ employee }) => employee.partyId),
      );
      const names = await positionsById(tx, [
        ...reviews.map(({ employee }) => employee.positionId),
        ...reviews.flatMap(({ accountPositionId }) =>
          accountPositionId === null ? [] : [accountPositionId],
        ),
      ]);
      const ref = (id: string) => ({ id, name: names.get(id)?.name ?? 'Cargo no disponible' });
      return reviews.map(({ employee, accountPositionId }) => {
        const person = people.get(employee.partyId);
        return {
          employee: {
            id: employee.id,
            name:
              person === undefined
                ? 'Persona no disponible'
                : `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim(),
          },
          position: ref(employee.positionId),
          account_position: accountPositionId === null ? null : ref(accountPositionId),
        };
      });
    });
  }

  private actor(principal: Principal, meta: RequestMeta): PositionActor & { userId: string } {
    return { tenantId: principal.tenantId, userId: principal.userId, at: this.clock.now(), meta };
  }
}

async function historyView(
  tx: TenantTransaction,
  rows: readonly HrPositionAssignment[],
  review: HrPositionReview | null,
  today: string,
): Promise<PositionHistory> {
  const names = await positionsById(tx, [
    ...rows.map(({ positionId }) => positionId),
    ...(review?.accountPositionId ? [review.accountPositionId] : []),
  ]);
  const ref = (id: string) => ({ id, name: names.get(id)?.name ?? 'Cargo no disponible' });
  return {
    data: rows.map((row) => ({
      id: row.id,
      position: ref(row.positionId),
      kind: row.kind === 'primary' ? 'primary' : 'additional',
      starts_on: toCalendarDate(row.startsOn),
      ends_on: row.endsOn === null ? null : toCalendarDate(row.endsOn),
      reason: row.reason,
      end_reason: row.endReason,
      current: isCurrent(row, today),
      version: row.version,
    })),
    review:
      review === null
        ? null
        : {
            id: review.id,
            account_position:
              review.accountPositionId === null ? null : ref(review.accountPositionId),
            version: review.version,
          },
  };
}
