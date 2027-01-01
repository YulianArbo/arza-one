import { trainingAudienceSchema } from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { recipientsOf, type TrainingScope } from '../domain/training-audience.js';
import { progressOf, type ProgressRow } from '../domain/training-progress.js';
import { hrConflict, hrNotFound, lockKey } from './hr-support.js';
import type { Loader, OrgSnapshot } from './training-audience.js';
import type { VersionedTarget } from './wellbeing-support.js';

// Lo común de las capacitaciones internas (B53): cómo se leen, quién ve cada una y quién la recibe.

export const WITH_DETAIL = {
  attendance: { where: { deletedAt: null } },
  materials: { where: { deletedAt: null }, orderBy: [{ position: 'asc' }, { id: 'asc' }] },
  _count: { select: { questions: { where: { deletedAt: null } } } },
} as const satisfies Prisma.HrTrainingInclude;

export type InternalRow = Prisma.HrTrainingGetPayload<{ include: typeof WITH_DETAIL }>;

export function scopeOf(row: InternalRow): TrainingScope {
  return {
    audience: trainingAudienceSchema.parse(row.audience),
    areaId: row.areaId,
    employeeIds: row.audienceEmployeeIds,
    companyWide: row.companyWide,
    ownerId: row.ownerId ?? '',
    ownerPositionId: row.ownerPositionId,
  };
}

export function isOpen(row: InternalRow): boolean {
  return row.stage === 'published' && row.status === 'scheduled';
}

/**
 * La maneja quien la cargó, mientras siga en ese cargo o conserve el permiso de compañía. Si cambió
 * de gerencia, deja de ver a la gente de la anterior; Talento humano puede cerrarla.
 */
export function isManagedBy(row: InternalRow, loader: Loader): boolean {
  if (row.ownerId !== loader.userId) return false;
  if (row.stage === 'draft') return true;
  return row.companyWide ? loader.company : row.ownerPositionId === loader.positionId;
}

/** Un borrador es solo de quien lo carga; Talento humano ve las que se publicaron. */
export function isSeenBy(row: InternalRow, loader: Loader): boolean {
  return isManagedBy(row, loader) || (loader.managesAll && row.publishedAt !== null);
}

export function missingTraining(): Error {
  return hrNotFound('La capacitación no existe.');
}

export async function internalRow(tx: TenantTransaction, id: string): Promise<InternalRow> {
  const row = await tx.hrTraining.findFirst({
    where: { id, origin: 'internal', deletedAt: null },
    include: WITH_DETAIL,
  });
  if (row === null) throw missingTraining();
  return row;
}

/** Los cambios de una capacitación, y los avances de su gente, van por turnos. */
export async function lockTraining(tx: TenantTransaction, id: string): Promise<void> {
  await lockKey(tx, `hr.internal-training:${id}`);
}

/** La capacitación que va a cambiar quien la cargó, en la versión que vio. */
export async function requireManaged(
  tx: TenantTransaction,
  loader: Loader,
  target: VersionedTarget,
): Promise<InternalRow> {
  await lockTraining(tx, target.id);
  const row = await internalRow(tx, target.id);
  if (!isManagedBy(row, loader)) throw missingTraining();
  if (row.version !== target.version) throw versionConflict();
  return row;
}

export function assertOpen(row: InternalRow): void {
  if (!isOpen(row)) throw hrConflict('La capacitación no está publicada.');
}

/** Borrador o publicada: todavía se puede cambiar. */
export function assertEditable(row: InternalRow): void {
  if (row.stage === 'closed' || row.status === 'cancelled') {
    throw hrConflict('La capacitación ya se cerró o se canceló.');
  }
}

/** Guarda el cambio y sube la versión. */
export async function saveRow(
  tx: TenantTransaction,
  row: InternalRow,
  data: Prisma.HrTrainingUncheckedUpdateManyInput,
): Promise<void> {
  const updated = await tx.hrTraining.updateMany({
    where: { id: row.id, version: row.version },
    data: { title: row.title, ...data },
  });
  if (updated.count !== 1) throw versionConflict();
}

export interface Participant extends ProgressRow {
  readonly employeeId: string;
}

const UNTOUCHED = { attended: null, openedMaterialIds: [], bestScore: null, approvedAt: null };

/**
 * Las personas de la capacitación con su avance. Con fecha, los convocados fijos; a su ritmo, los
 * que les llega hoy más quienes ya aprobaron y salieron del equipo. Cerrada, lo que quedó guardado.
 */
export function participantsOf(org: OrgSnapshot, row: InternalRow): Participant[] {
  const fixed = row.stage !== 'draft' && (row.modality === 'scheduled' || !isOpen(row));
  if (fixed) return row.attendance;
  const saved = new Map(row.attendance.map((entry) => [entry.employeeId, entry]));
  const current = recipientsOf(org, scopeOf(row)).map(({ id }) => id);
  const approved = row.attendance.filter(({ approvedAt }) => approvedAt !== null);
  const ids = new Set([...current, ...approved.map(({ employeeId }) => employeeId)]);
  return [...ids].map((employeeId) => saved.get(employeeId) ?? { employeeId, ...UNTOUCHED });
}

export function figuresOf(participants: readonly Participant[]): {
  people: number;
  approved: number;
  in_progress: number;
  pending: number;
} {
  const count = (status: string) =>
    participants.filter((one) => progressOf(one, true) === status).length;
  return {
    people: participants.length,
    approved: count('approved'),
    in_progress: count('in_progress'),
    pending: count('pending'),
  };
}
