import {
  certificateDeliverySchema,
  certificateOriginSchema,
  employmentCertificateListSchema,
  employmentCertificateSchema,
  type EmploymentCertificate,
  type EmploymentCertificateList,
} from '@arza/contracts';

import type { HrEmploymentCertificate } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { systemFormPdf } from '../../doc/index.js';

// Vista de los certificados laborales: la misma para Talento Humano y para el propio colaborador.

async function certificateView(
  tx: TenantTransaction,
  row: HrEmploymentCertificate,
): Promise<EmploymentCertificate> {
  const pdf = row.recordId === null ? null : await systemFormPdf(tx, row.recordId);
  return {
    id: row.id,
    status: employmentCertificateSchema.shape.status.parse(row.status),
    include_salary: row.includeSalary,
    pdf_status: pdf?.status ?? null,
    code: row.code,
    origin: certificateOriginSchema.parse(row.origin),
    addressee: row.addressee,
    past: row.past,
    delivery: certificateDeliverySchema.parse(row.delivery),
    mailed_at: row.mailedAt?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    version: row.version,
  };
}

export async function certificateList(
  tx: TenantTransaction,
  employeeId: string,
): Promise<EmploymentCertificateList> {
  const rows = await tx.hrEmploymentCertificate.findMany({
    where: { employeeId, deletedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
  });
  const data: EmploymentCertificate[] = [];
  for (const row of rows) data.push(await certificateView(tx, row));
  return employmentCertificateListSchema.parse({ data });
}

/** El PDF listo de un certificado expedido; null si todavía no está. */
export async function certificatePdf(
  tx: TenantTransaction,
  row: Pick<HrEmploymentCertificate, 'recordId' | 'status'>,
): Promise<string | null> {
  if (row.status !== 'issued' || row.recordId === null) return null;
  const pdf = await systemFormPdf(tx, row.recordId);
  return pdf?.status === 'ready' ? (pdf.fileId ?? null) : null;
}
