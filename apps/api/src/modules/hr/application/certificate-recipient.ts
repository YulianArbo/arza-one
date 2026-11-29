import type { TenantTransaction } from '../../../platform/database/tenant-context.js';

/** Cuenta vigente a la que le corresponde el aviso, sin datos del PDF. */
export async function employmentCertificateRecipient(
  tx: TenantTransaction,
  id: string,
): Promise<string | null> {
  const row = await tx.hrEmploymentCertificate.findFirst({
    where: {
      id,
      status: 'issued',
      deletedAt: null,
      employee: { status: 'active', deletedAt: null },
    },
    select: { createdBy: true, employee: { select: { userId: true } } },
  });
  return row === null || row.createdBy !== row.employee.userId ? null : row.createdBy;
}
