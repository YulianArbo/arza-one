import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { missingBeforeSigning } from '../domain/signature-readiness.js';
import { fileOverview } from './employee-file-store.js';
import { hrConflict } from './hr-support.js';

/** Impide la firma de la Dirección mientras falten ítems de la historia laboral (decisión 23). */
export async function assertReadyToSign(tx: TenantTransaction, employeeId: string): Promise<void> {
  const owner = await tx.hrEmployee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, origin: true, positionId: true },
  });
  if (owner === null) return;
  const pending = missingBeforeSigning((await fileOverview(tx, owner)).entries);
  if (pending.length === 0) return;
  throw hrConflict(
    `Antes de firmar, Talento Humano debe completar en la historia laboral: ${pending.join('; ')}.`,
  );
}
