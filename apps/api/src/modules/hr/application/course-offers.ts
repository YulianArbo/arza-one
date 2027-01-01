import { Inject, Injectable } from '@nestjs/common';
import {
  courseOfferSchema,
  openCourseSchema,
  type CourseOffer,
  type CreateCourseOffer,
  type OpenCourse,
} from '@arza/contracts';

import type { HrCourseOffer, HrTrainingPartner, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import {
  auditHr,
  employeeOfUser,
  hrConflict,
  hrInvalid,
  hrNotFound,
  lockKey,
  type HrActor,
} from './hr-support.js';
import { partnerRefs, partnerStatus } from './training-partners.js';
import { seatsLeft, type VersionedTarget } from './wellbeing-support.js';

// Oferta de cursos (B53). Talento humano la publica y la cierra; cerrarla no cambia lo ya inscrito.
// «En convenio» solo se dice mientras el convenio de la entidad esté vigente.

type CourseRow = HrCourseOffer & { readonly partner: HrTrainingPartner };

const calendar = (date: Date | null) => (date === null ? null : toCalendarDate(date));
const stored = (date: string | null) => (date === null ? null : fromCalendarDate(date));

/** Inscripciones que siguen vivas: con una de estas, la persona no se inscribe otra vez. */
export const CURRENT_ENROLLMENT = { notIn: ['rejected', 'cancelled'] };

/** Abierto, sin que haya pasado el último día para inscribirse ni el curso. */
export function openCourses(today: string): Prisma.HrCourseOfferWhereInput {
  const day = fromCalendarDate(today);
  return {
    status: 'open',
    deletedAt: null,
    AND: [
      { OR: [{ enrollUntil: null }, { enrollUntil: { gte: day } }] },
      { OR: [{ endsOn: null }, { endsOn: { gte: day } }] },
    ],
  };
}

function dataOf(input: CreateCourseOffer) {
  return {
    partnerId: input.partner_id,
    title: input.title,
    description: input.description,
    modality: input.modality,
    hours: input.hours,
    startsOn: stored(input.starts_on),
    endsOn: stored(input.ends_on),
    enrollUntil: stored(input.enroll_until),
    schedule: input.schedule,
    withinWorkingHours: input.within_working_hours,
    cost: input.cost,
    givesCertificate: input.gives_certificate,
    underAgreement: input.under_agreement,
    enrollmentMode: input.enrollment_mode,
    linkUrl: input.link_url,
    seats: input.seats,
  };
}

function commonView(row: CourseRow, partner: { id: string; name: string }, today: string) {
  return {
    id: row.id,
    partner,
    title: row.title,
    description: row.description,
    modality: row.modality,
    hours: row.hours,
    starts_on: calendar(row.startsOn),
    ends_on: calendar(row.endsOn),
    enroll_until: calendar(row.enrollUntil),
    schedule: row.schedule,
    within_working_hours: row.withinWorkingHours,
    cost: row.cost.toFixed(2),
    gives_certificate: row.givesCertificate,
    under_agreement: row.underAgreement && partnerStatus(row.partner, today) === 'in_force',
    enrollment_mode: row.enrollmentMode,
    link_url: row.linkUrl,
    seats: row.seats,
  };
}

async function namesOf(tx: TenantTransaction, rows: readonly CourseRow[]) {
  const names = await partnerRefs(
    tx,
    rows.map(({ partner }) => partner),
  );
  return (row: CourseRow) => names.get(row.partnerId) ?? { id: row.partnerId, name: 'Entidad' };
}

@Injectable()
export class CourseOffers {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Lo que ve cada colaborador, con su propia inscripción si ya tiene una. */
  async open(principal: Principal): Promise<OpenCourse[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      const rows = await tx.hrCourseOffer.findMany({
        where: openCourses(today),
        include: { partner: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 200,
      });
      const enrollments =
        own === null
          ? []
          : await tx.hrCourseEnrollment.findMany({
              where: { employeeId: own.id, status: CURRENT_ENROLLMENT, deletedAt: null },
            });
      const statuses = new Map(enrollments.map(({ courseId, status }) => [courseId, status]));
      const nameOf = await namesOf(tx, rows);
      return rows.map((row) =>
        openCourseSchema.parse({
          ...commonView(row, nameOf(row), today),
          seats_left: seatsLeft(row),
          enrollment_status: statuses.get(row.id) ?? null,
        }),
      );
    });
  }

  async list(principal: Principal): Promise<CourseOffer[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrCourseOffer.findMany({
        where: { deletedAt: null },
        include: { partner: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 500,
      });
      const nameOf = await namesOf(tx, rows);
      return rows.map((row) =>
        courseOfferSchema.parse({
          ...commonView(row, nameOf(row), today),
          status: row.status,
          taken_seats: row.takenSeats,
          version: row.version,
        }),
      );
    });
  }

  async create(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: CreateCourseOffer,
  ): Promise<string> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `hr.course:${actor.tenantId}:${key}`);
      const existing = await tx.hrCourseOffer.findUnique({
        where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: key } },
      });
      if (existing !== null) {
        if (existing.title !== input.title) throw idempotencyKeyReused();
        return existing.id;
      }
      await this.assertOffer(tx, input, bogotaToday(actor.at));
      const row = await tx.hrCourseOffer.create({
        data: { ...dataOf(input), tenantId: actor.tenantId, requestKey: key },
      });
      await auditHr(tx, actor, {
        action: 'hr.course.create',
        entityType: 'hr_course_offer',
        entityId: row.id,
        changes: { ...input },
      });
      return row.id;
    });
  }

  async close(principal: Principal, meta: RequestMeta, target: VersionedTarget): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.hrCourseOffer.findFirst({ where: { id: target.id, deletedAt: null } });
      if (row === null) throw hrNotFound('El curso no existe.');
      if (row.status === 'closed') throw hrConflict('El curso ya está cerrado.');
      const updated = await tx.hrCourseOffer.updateMany({
        where: { id: row.id, version: target.version },
        data: { status: 'closed' },
      });
      if (updated.count !== 1) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.course.close',
        entityType: 'hr_course_offer',
        entityId: row.id,
        changes: { status: { from: 'open', to: 'closed' } },
      });
    });
  }

  private async assertOffer(tx: TenantTransaction, input: CreateCourseOffer, today: string) {
    const partner = await tx.hrTrainingPartner.findFirst({
      where: { id: input.partner_id, deletedAt: null },
    });
    if (partner === null) throw hrInvalid('La entidad no existe.');
    if (input.under_agreement && partnerStatus(partner, today) !== 'in_force') {
      throw hrInvalid('La entidad no tiene un convenio vigente: no puede decir «en convenio».');
    }
    if ((input.enroll_until ?? today) < today || (input.ends_on ?? today) < today) {
      throw hrInvalid('Las fechas del curso ya pasaron.');
    }
  }
}
