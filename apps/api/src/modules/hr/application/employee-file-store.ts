import { FILE_ITEMS, type FileEntry, type FileItem, type FileResult } from '@arza/contracts';

import type { HrFileSupport } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, catalogLabels, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import {
  fileEntries,
  fileTally,
  isOfficialItem,
  lastReview,
  type FileContext,
} from '../domain/employee-file.js';
import { hrConflict, hrNotFound, refOf, userRefs, type HrActor } from './hr-support.js';

/** Quien escribe en el expediente y cuándo. */
export type FileActor = Pick<HrActor, 'tenantId' | 'userId' | 'at'>;

// Lectura y escritura de la historia laboral (B51, E3) que comparten Talento Humano, el propio
// colaborador y la vinculación: la lista según RE-GTH-002 y los cargos, y las versiones del soporte.

/** Lista de la empresa con los soportes adicionales que puede pedir un cargo. */
export const EXTRA_FILE_ITEMS = 'hr_file_extra_items';

/** Estados de una versión que la hacen el soporte vigente del ítem. */
const CURRENT_SUPPORT_STATES = ['in_review', 'received'];

/** El colaborador del expediente: su ficha, la forma de vinculación y el cargo principal. */
export interface FileOwner {
  readonly id: string;
  readonly origin: string;
  readonly positionId: string;
}

/** Cargos vigentes: el principal y los adicionales que no han terminado. */
async function currentPositions(tx: TenantTransaction, owner: FileOwner): Promise<string[]> {
  const additional = await tx.hrPositionAssignment.findMany({
    where: { employeeId: owner.id, kind: 'additional', endsOn: null, deletedAt: null },
    select: { positionId: true },
  });
  return [owner.positionId, ...additional.map(({ positionId }) => positionId)];
}

async function requirementsOf(
  tx: TenantTransaction,
  owner: FileOwner,
  labels: Map<string, string>,
) {
  const positions = await currentPositions(tx, owner);
  const rows = await tx.hrPositionFileRequirement.findMany({
    where: { positionId: { in: positions }, deletedAt: null },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  const notApplicable = new Map<FileItem, string>();
  const extras = new Map<string, string>();
  for (const row of rows) {
    if (row.kind === 'additional') extras.set(row.item, labels.get(row.item) ?? row.item);
    const mainPosition = row.positionId === owner.positionId;
    if (row.kind === 'not_applicable' && mainPosition && isOfficialItem(row.item)) {
      notApplicable.set(row.item, row.justification ?? FILE_ITEMS[row.item]);
    }
  }
  return { notApplicable, extras };
}

async function expirationsOf(tx: TenantTransaction, employeeId: string) {
  const supports = await tx.hrFileSupport.findMany({
    where: {
      employeeId,
      state: { in: CURRENT_SUPPORT_STATES },
      expiresOn: { not: null },
      deletedAt: null,
    },
    select: { item: true, expiresOn: true },
  });
  return new Map(
    supports.flatMap(({ item, expiresOn }) =>
      expiresOn === null ? [] : [[item, toCalendarDate(expiresOn)] as const],
    ),
  );
}

async function loadFileContext(tx: TenantTransaction, owner: FileOwner): Promise<FileContext> {
  const labels = await catalogLabels(tx, EXTRA_FILE_ITEMS);
  const rows = await tx.hrFileChecklistItem.findMany({
    where: { employeeId: owner.id, deletedAt: null, item: { not: 'education' } },
  });
  return {
    origin: owner.origin,
    requirements: await requirementsOf(tx, owner, labels),
    rows,
    expirations: await expirationsOf(tx, owner.id),
    extraLabels: labels,
  };
}

/** La lista del colaborador y el resultado de la verificación. */
export async function fileOverview(
  tx: TenantTransaction,
  owner: FileOwner,
): Promise<{ readonly entries: FileEntry[]; readonly result: FileResult }> {
  const context = await loadFileContext(tx, owner);
  const entries = fileEntries(context);
  const review = lastReview(context.rows);
  const people = await userRefs(tx, [review?.by ?? null]);
  return {
    entries,
    result: {
      ...fileTally(entries),
      verified_by: refOf(people, review?.by ?? null),
      verified_on: review === null ? null : bogotaToday(review.at),
    },
  };
}

/** El ítem en la lista del colaborador; uno que no le corresponde no existe. */
export function requireEntry(entries: readonly FileEntry[], item: string): FileEntry {
  const entry = entries.find((candidate) => candidate.item === item);
  if (entry === undefined) throw hrNotFound('El ítem no hace parte de este expediente.');
  return entry;
}

export function assertEditable(entry: FileEntry): void {
  if (entry.editable) return;
  throw hrConflict('Este ítem se actualiza con los documentos de la vinculación.');
}

/** Crea la fila del ítem si todavía no existe; el ítem sin fila está pendiente en su versión 1. */
export async function ensureFileRow(
  tx: TenantTransaction,
  tenantId: string,
  owner: FileOwner,
  item: string,
): Promise<void> {
  await tx.hrFileChecklistItem.createMany({
    data: [{ tenantId, employeeId: owner.id, item }],
    skipDuplicates: true,
  });
}

export async function currentSupport(
  tx: TenantTransaction,
  employeeId: string,
  item: string,
): Promise<HrFileSupport | null> {
  return tx.hrFileSupport.findFirst({
    where: { employeeId, item, state: { in: CURRENT_SUPPORT_STATES }, deletedAt: null },
  });
}

/** Cierra la versión vigente del soporte con su nuevo estado y quién decidió. */
export async function closeCurrentSupport(
  tx: TenantTransaction,
  actor: FileActor,
  target: { readonly employeeId: string; readonly item: string },
  closing: { readonly state: string; readonly reason: string | null },
): Promise<HrFileSupport | null> {
  const current = await currentSupport(tx, target.employeeId, target.item);
  if (current === null) return null;
  await tx.hrFileSupport.update({
    where: { id: current.id },
    data: {
      state: closing.state,
      reason: closing.reason,
      decidedBy: actor.userId,
      decidedAt: actor.at,
    },
  });
  return current;
}

/** Guarda una versión nueva del soporte. */
export async function addSupport(
  tx: TenantTransaction,
  actor: FileActor,
  support: {
    readonly employeeId: string;
    readonly item: string;
    readonly fileId: string;
    readonly source: 'hr' | 'employee' | 'system';
    readonly state: 'in_review' | 'received';
    /** Quién subió el archivo, si no es quien lo registra (B51, E5.2). */
    readonly uploadedBy?: string;
    /** Vencimiento del soporte, si tiene (B52). */
    readonly expiresOn?: string | null;
  },
): Promise<void> {
  const decided = support.state === 'received';
  const { uploadedBy, expiresOn = null, ...row } = support;
  await tx.hrFileSupport.create({
    data: {
      tenantId: actor.tenantId,
      ...row,
      expiresOn: expiresOn === null ? null : fromCalendarDate(expiresOn),
      uploadedBy: uploadedBy ?? actor.userId,
      uploadedAt: actor.at,
      decidedBy: decided ? actor.userId : null,
      decidedAt: decided ? actor.at : null,
    },
  });
}

/** Expediente inicial de la vinculación: el contrato y la autorización de datos ya recibidos. */
export async function openEmployeeFile(
  tx: TenantTransaction,
  actor: FileActor,
  opening: { readonly employeeId: string; readonly contractFileId: string | null },
): Promise<void> {
  const { employeeId, contractFileId } = opening;
  const received: FileItem[] = ['data_authorization'];
  if (contractFileId !== null) received.push('signed_contract');
  await tx.hrFileChecklistItem.createMany({
    data: received.map((item) => ({
      tenantId: actor.tenantId,
      employeeId,
      item,
      status: 'received',
      documentId: item === 'signed_contract' ? contractFileId : null,
    })),
  });
  if (contractFileId === null) return;
  await addSupport(tx, actor, {
    employeeId,
    item: 'signed_contract',
    fileId: contractFileId,
    source: 'system',
    state: 'received',
  });
}

/**
 * Soporte que llega aprobado por otro camino, como un cambio de dato protegido (B51, E5.2): queda
 * recibido, el anterior pasa al historial y el ítem queda verificado por quien decidió.
 */
export async function receiveSupport(
  tx: TenantTransaction,
  actor: FileActor,
  owner: FileOwner,
  support: { readonly item: FileItem; readonly fileId: string; readonly uploadedBy: string },
): Promise<void> {
  const { item, fileId } = support;
  const employeeId = owner.id;
  await ensureFileRow(tx, actor.tenantId, owner, item);
  await closeCurrentSupport(tx, actor, { employeeId, item }, { state: 'replaced', reason: null });
  await addSupport(tx, actor, { ...support, employeeId, source: 'employee', state: 'received' });
  await tx.hrFileChecklistItem.updateMany({
    where: { employeeId, item, deletedAt: null },
    data: {
      status: 'received',
      documentId: fileId,
      rejectionReason: null,
      reviewedBy: actor.userId,
      reviewedAt: actor.at,
    },
  });
}
