import {
  ownEnrollmentSchema,
  type CourseEnrollmentStatus,
  type HrRef,
  type OwnEnrollment,
} from '@arza/contracts';

import type {
  HrCourseEnrollment,
  HrCourseOffer,
  HrTrainingPartner,
  Prisma,
} from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { auditHr, hrConflict, type HrActor } from './hr-support.js';
import { partnerRefs } from './training-partners.js';
import { lockSeats, type VersionedTarget } from './wellbeing-support.js';

// Lo común de las inscripciones a cursos (B53): cómo se muestran y cómo cambian de estado.

export const WITH_COURSE = { course: { include: { partner: true } } } as const;

export type EnrollmentRow = HrCourseEnrollment & {
  readonly course: HrCourseOffer & { readonly partner: HrTrainingPartner };
};

/** Datos de la inscripción que ven la persona y Talento humano. */
export async function enrollmentViews(
  tx: TenantTransaction,
  rows: readonly EnrollmentRow[],
): Promise<OwnEnrollment[]> {
  const partners: Map<string, HrRef> = await partnerRefs(
    tx,
    rows.map(({ course }) => course.partner),
  );
  return rows.map((row) =>
    ownEnrollmentSchema.parse({
      id: row.id,
      course: { id: row.courseId, name: row.course.title },
      partner: partners.get(row.course.partnerId)?.name ?? 'Entidad',
      status: row.status,
      reason: row.reason,
      gives_certificate: row.course.givesCertificate,
      has_certificate: row.certificateFileId !== null,
      requested_at: row.requestedAt.toISOString(),
      version: row.version,
    }),
  );
}

export interface EnrollmentMove {
  readonly action: string;
  readonly from: readonly CourseEnrollmentStatus[];
  readonly to: CourseEnrollmentStatus;
  readonly reason?: string;
  readonly certificateFileId?: string | null;
}

function moveChanges(row: HrCourseEnrollment, move: EnrollmentMove): Prisma.InputJsonObject {
  const { reason, certificateFileId: file } = move;
  return {
    status: { from: row.status, to: move.to },
    ...(reason === undefined ? {} : { reason }),
    ...(file === undefined
      ? {}
      : { certificate_file_id: { from: row.certificateFileId, to: file } }),
  };
}

/** Cambia el estado con su auditoría; el rechazo y la cancelación devuelven el cupo. */
export async function moveEnrollment(
  tx: TenantTransaction,
  actor: HrActor,
  row: HrCourseEnrollment,
  target: VersionedTarget,
  move: EnrollmentMove,
): Promise<void> {
  if (row.version !== target.version) throw versionConflict();
  if (!move.from.some((status) => status === row.status)) {
    throw hrConflict('La inscripción ya cambió de estado.');
  }
  const releases = row.holdsSeat && (move.to === 'rejected' || move.to === 'cancelled');
  if (releases) await lockSeats(tx, row.courseId);
  const data: Prisma.HrCourseEnrollmentUpdateManyMutationInput = {
    status: move.to,
    reason: move.reason ?? null,
    ...(releases ? { holdsSeat: false } : {}),
    ...(move.certificateFileId === undefined ? {} : { certificateFileId: move.certificateFileId }),
  };
  const updated = await tx.hrCourseEnrollment.updateMany({
    where: { id: row.id, version: row.version, status: row.status },
    data,
  });
  if (updated.count !== 1) throw versionConflict();
  if (releases) {
    await tx.hrCourseOffer.update({
      where: { id: row.courseId },
      data: { takenSeats: { decrement: 1 } },
    });
  }
  const changes = moveChanges(row, move);
  const entity = { entityType: 'hr_course_enrollment', entityId: row.id };
  await auditHr(tx, actor, { action: move.action, ...entity, changes });
}
