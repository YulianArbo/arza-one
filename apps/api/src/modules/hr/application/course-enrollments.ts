import { Inject, Injectable } from '@nestjs/common';
import { courseEnrollmentSchema, type CourseEnrollment } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import {
  enrollmentViews,
  moveEnrollment,
  WITH_COURSE,
  type EnrollmentMove,
  type EnrollmentRow,
} from './course-enrollment-support.js';
import { employeeRefsById, hrConflict, hrNotFound, type HrActor } from './hr-support.js';
import type { VersionedTarget } from './wellbeing-support.js';

// Lo que Talento humano hace con las inscripciones (B53): confirmar o rechazar la solicitud, y
// aprobar o devolver el certificado.

/** Avisa a la persona lo que se decidió; el evento solo lleva identificadores. */
async function announce(
  tx: TenantTransaction,
  actor: HrActor,
  row: EnrollmentRow,
  action: string,
): Promise<void> {
  const { userId } = await tx.hrEmployee.findUniqueOrThrow({ where: { id: row.employeeId } });
  await addOutboxEvent(tx, {
    tenantId: actor.tenantId,
    actorId: actor.userId,
    occurredAt: actor.at,
    eventType: 'hr.course.decided',
    payload: {
      enrollment_id: row.id,
      decision: action.split('.').at(-1) ?? '',
      recipients: userId === null ? [] : [userId],
    },
  });
}

@Injectable()
export class CourseEnrollments {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<CourseEnrollment[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrCourseEnrollment.findMany({
        where: { deletedAt: null },
        include: WITH_COURSE,
        orderBy: [{ requestedAt: 'desc' }, { id: 'asc' }],
        take: 500,
      });
      const views = await enrollmentViews(tx, rows);
      const people = await employeeRefsById(
        tx,
        rows.map(({ employeeId }) => employeeId),
      );
      return rows.map((row, index) =>
        courseEnrollmentSchema.parse({
          ...views[index],
          employee: people.get(row.employeeId) ?? { id: row.employeeId, name: 'Colaborador' },
          within_working_hours: row.course.withinWorkingHours,
        }),
      );
    });
  }

  async confirm(principal: Principal, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    await this.move(principal, meta, target, () => ({
      action: 'hr.course_enrollment.confirm',
      from: ['requested'],
      to: 'enrolled',
    }));
  }

  async reject(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    reason: string,
  ): Promise<void> {
    await this.move(principal, meta, target, () => ({
      action: 'hr.course_enrollment.reject',
      from: ['requested'],
      to: 'rejected',
      reason,
    }));
  }

  /** Aprueba el certificado; si el curso no lo entrega, da por terminada la inscripción. */
  async approve(principal: Principal, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    await this.move(principal, meta, target, ({ status, course }) => {
      if (status === 'enrolled' && course.givesCertificate) {
        throw hrConflict('La persona todavía no ha adjuntado su certificado.');
      }
      return {
        action: 'hr.course_enrollment.approve',
        from: ['enrolled', 'certificate_review'],
        to: 'completed',
      };
    });
  }

  /** El certificado no sirve: la persona ve el motivo y adjunta otro. */
  async returnCertificate(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    reason: string,
  ): Promise<void> {
    await this.move(principal, meta, target, () => ({
      action: 'hr.course_enrollment.return',
      from: ['certificate_review'],
      to: 'enrolled',
      reason,
      certificateFileId: null,
    }));
  }

  private async move(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    moveOf: (row: EnrollmentRow) => EnrollmentMove,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx: TenantTransaction) => {
      const row = await tx.hrCourseEnrollment.findFirst({
        where: { id: target.id, deletedAt: null },
        include: WITH_COURSE,
      });
      if (row === null) throw hrNotFound('La inscripción no existe.');
      const move = moveOf(row);
      await moveEnrollment(tx, actor, row, target, move);
      await announce(tx, actor, row, move.action);
    });
  }
}
