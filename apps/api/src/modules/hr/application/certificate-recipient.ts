import type { TenantTransaction } from '../../../platform/database/tenant-context.js';

/**
 * Cuenta vigente del colaborador al que le corresponde el aviso, sin datos del PDF. Al retirado no
 * se le avisa en la plataforma: le llega el enlace a su correo personal (B51, decisión 34).
 */
export async function employmentCertificateRecipient(
  tx: TenantTransaction,
  id: string,
): Promise<string | null> {
  const row = await tx.hrEmploymentCertificate.findFirst({
    where: {
      id,
      status: 'issued',
      delivery: 'account',
      deletedAt: null,
      employee: { status: 'active', deletedAt: null },
    },
    select: { employee: { select: { userId: true } } },
  });
  return row?.employee.userId ?? null;
}
