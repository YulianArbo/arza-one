import {
  BREAK_TYPES_CATALOG,
  type BreakMaterial,
  type BreakProgram,
  type BreakStep,
  type ManagedBreakMaterial,
  type OwnBreak,
} from '@arza/contracts';

import type {
  SstBreak,
  SstBreakMaterial,
  SstBreakProgram,
} from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { addDays, catalogLabels, toCalendarDate } from '../../core/index.js';
import { sstInvalid } from './sst-support.js';

// Cómo se muestran las pausas activas (B53), el material y el programa.

function materialView(row: SstBreakMaterial, labels: ReadonlyMap<string, string>): BreakMaterial {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    type_label: labels.get(row.type) ?? row.type,
    minutes: row.minutes,
    posture: row.posture as BreakMaterial['posture'],
    with_music: row.withMusic,
    steps: row.steps as unknown as BreakStep[],
    has_file: row.fileId !== null,
    video_url: row.videoUrl,
    source: row.source,
  };
}

export async function materialViews(
  tx: TenantTransaction,
  rows: readonly SstBreakMaterial[],
): Promise<BreakMaterial[]> {
  const labels = await catalogLabels(tx, BREAK_TYPES_CATALOG);
  return rows.map((row) => materialView(row, labels));
}

export async function managedMaterialViews(
  tx: TenantTransaction,
  rows: readonly SstBreakMaterial[],
): Promise<ManagedBreakMaterial[]> {
  const labels = await catalogLabels(tx, BREAK_TYPES_CATALOG);
  return rows.map((row) => ({
    ...materialView(row, labels),
    status: row.status as ManagedBreakMaterial['status'],
    file_id: row.fileId,
    version: row.version,
  }));
}

/** El material publicado, o el error de que ya no se ofrece. */
export async function requirePublishedMaterial(
  tx: TenantTransaction,
  id: string,
): Promise<SstBreakMaterial> {
  const row = await tx.sstBreakMaterial.findFirst({
    where: { id, status: 'published', deletedAt: null },
  });
  if (row === null) throw sstInvalid('Esa pausa ya no está publicada. Escoja otra.');
  return row;
}

/** Versión del programa con la fecha como texto, para compararla con cada día. */
export type ProgramRow = Omit<SstBreakProgram, 'validFrom'> & { readonly validFrom: string };

/** Todas las versiones del programa, de la primera a la última. */
export async function programRows(tx: TenantTransaction): Promise<ProgramRow[]> {
  const rows = await tx.sstBreakProgram.findMany({
    where: { deletedAt: null },
    orderBy: { validFrom: 'asc' },
  });
  return rows.map((row) => ({ ...row, validFrom: toCalendarDate(row.validFrom) }));
}

/** Cada versión rige hasta el día antes de que empiece la siguiente. */
export function programView(row: ProgramRow, all: readonly ProgramRow[]): BreakProgram {
  const next = all.find((other) => other.validFrom > row.validFrom);
  return {
    id: row.id,
    pauses_per_day: row.pausesPerDay,
    min_minutes: row.minMinutes,
    suggested_times: row.suggestedTimes,
    days: row.days,
    reminder: row.reminder,
    valid_from: row.validFrom,
    valid_to: next === undefined ? null : addDays(next.validFrom, -1),
    version: row.version,
  };
}

export function ownBreakView(row: SstBreak): OwnBreak {
  return {
    id: row.id,
    date: toCalendarDate(row.onDate),
    activity: row.activity,
    material_id: row.materialId,
    form: row.form as OwnBreak['form'],
    status: row.status as OwnBreak['status'],
    started_at: row.startedAt.toISOString(),
    finished_at: row.finishedAt?.toISOString() ?? null,
    paused_at: row.pausedAt?.toISOString() ?? null,
    paused_seconds: row.pausedSeconds,
    minutes: row.minutes,
    counts: row.counts && row.status === 'done',
    void_reason: row.voidReason,
    version: row.version,
  };
}
