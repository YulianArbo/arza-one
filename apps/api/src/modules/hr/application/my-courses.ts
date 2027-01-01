import { Inject, Injectable } from '@nestjs/common';
import type { OwnEnrollment } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday } from '../../core/index.js';
import { enrollmentViews, moveEnrollment, WITH_COURSE } from './course-enrollment-support.js';
import { CURRENT_ENROLLMENT, openCourses } from './course-offers.js';
import {
  auditHr,
  employeeOfUser,
  hrConflict,
  hrNotFound,
  requireOwnEmployee,
  type HrActor,
} from './hr-support.js';
import { assertOwnFile, lockSeats, seatsLeft, type VersionedTarget } from './wellbeing-support.js';

// Los cursos de cada colaborador (B53). La persona sale de la sesión. Si la inscripción es aquí,
// la solicitud reserva el cupo y la confirma Talento humano; si es en la entidad, los cupos los
// lleva ella y «Ya me inscribí» deja la inscripción lista.

@Injectable()
export class MyCourses {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<OwnEnrollment[]> {
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      if (own === null) return [];
      const rows = await tx.hrCourseEnrollment.findMany({
        where: { employeeId: own.id, deletedAt: null },
        include: WITH_COURSE,
        orderBy: [{ requestedAt: 'desc' }, { id: 'asc' }],
      });
      return enrollmentViews(tx, rows);
    });
  }

  async enroll(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    courseId: string,
  ): Promise<string> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const own = await requireOwnEmployee(tx, principal.userId);
      await lockSeats(tx, courseId);
      const repeated = await tx.hrCourseEnrollment.findUnique({
        where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: key } },
      });
      if (repeated !== null) {
        if (repeated.employeeId !== own.id || repeated.courseId !== courseId) {
          throw idempotencyKeyReused();
        }
        return repeated.id;
      }
      const holdsSeat = await this.reserve(tx, courseId, own.id, bogotaToday(actor.at));
      const row = await tx.hrCourseEnrollment.create({
        data: {
          tenantId: actor.tenantId,
          courseId,
          employeeId: own.id,
          status: holdsSeat ? 'requested' : 'enrolled',
          holdsSeat,
          requestedAt: actor.at,
          requestKey: key,
        },
      });
      await auditHr(tx, actor, {
        action: 'hr.course_enrollment.request',
        entityType: 'hr_course_enrollment',
        entityId: row.id,
        changes: { course_id: courseId, status: row.status },
      });
      return row.id;
    });
  }

  async attachCertificate(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    fileId: string,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.own(tx, principal, target.id);
      if (!row.course.givesCertificate) throw hrConflict('Este curso no entrega certificado.');
      await assertOwnFile(tx, principal, fileId, 'certificate');
      await moveEnrollment(tx, actor, row, target, {
        action: 'hr.course_enrollment.certificate',
        from: ['enrolled'],
        to: 'certificate_review',
        certificateFileId: fileId,
      });
    });
  }

  async cancel(principal: Principal, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.own(tx, principal, target.id);
      await moveEnrollment(tx, actor, row, target, {
        action: 'hr.course_enrollment.cancel',
        from: ['requested', 'enrolled'],
        to: 'cancelled',
      });
    });
  }

  private async own(tx: TenantTransaction, principal: Principal, id: string) {
    const own = await requireOwnEmployee(tx, principal.userId);
    const row = await tx.hrCourseEnrollment.findFirst({
      where: { id, employeeId: own.id, deletedAt: null },
      include: WITH_COURSE,
    });
    if (row === null) throw hrNotFound('La inscripción no existe.');
    return row;
  }

  /** Toma el cupo si la inscripción es aquí; devuelve si lo tomó. */
  private async reserve(
    tx: TenantTransaction,
    courseId: string,
    employeeId: string,
    today: string,
  ): Promise<boolean> {
    const course = await tx.hrCourseOffer.findFirst({
      where: { id: courseId, ...openCourses(today) },
    });
    if (course === null) throw hrNotFound('El curso no existe o ya cerró sus inscripciones.');
    const current = await tx.hrCourseEnrollment.count({
      where: { courseId, employeeId, status: CURRENT_ENROLLMENT, deletedAt: null },
    });
    if (current > 0) throw hrConflict('Ya tiene una inscripción a este curso.');
    if (course.enrollmentMode === 'partner') return false;
    if (seatsLeft(course) === 0) throw hrConflict('Ya no quedan cupos en este curso.');
    await tx.hrCourseOffer.update({
      where: { id: course.id },
      data: { takenSeats: { increment: 1 } },
    });
    return true;
  }
}
