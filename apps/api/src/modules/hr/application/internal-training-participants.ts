import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { InternalRow } from './internal-training-support.js';

// La fila de cada persona en una capacitación interna (B53) es la misma asistencia de las demás
// formaciones: nace al convocarla, o con su primer avance si es a su ritmo.

export async function ensureParticipant(
  tx: TenantTransaction,
  row: Pick<InternalRow, 'id' | 'tenantId'>,
  employeeId: string,
): Promise<void> {
  const link = { tenantId: row.tenantId, trainingId: row.id, employeeId };
  await tx.hrTrainingAttendance.upsert({
    where: { tenantId_trainingId_employeeId: link },
    create: link,
    update: { deletedAt: null },
  });
}

/**
 * Deja fija la lista: entran las personas dadas y salen las demás, salvo quien ya aprobó o asistió,
 * que se conserva.
 */
export async function fixParticipants(
  tx: TenantTransaction,
  row: InternalRow,
  employeeIds: readonly string[],
  at: Date,
): Promise<void> {
  const saved = new Set(row.attendance.map(({ employeeId }) => employeeId));
  for (const employeeId of employeeIds) {
    if (!saved.has(employeeId)) await ensureParticipant(tx, row, employeeId);
  }
  await tx.hrTrainingAttendance.updateMany({
    where: {
      trainingId: row.id,
      employeeId: { notIn: [...employeeIds] },
      approvedAt: null,
      // «Distinto de sí» no encuentra a quien aún no tiene asistencia registrada.
      OR: [{ attended: null }, { attended: false }],
      deletedAt: null,
    },
    data: { deletedAt: at },
  });
}
