import { REPORTS, type ReportKey } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, toCalendarDate, type ReportFormat } from '../../core/index.js';
import { currentVersionOf } from './designated-documents.js';

/** Versión y fecha con que el formato de un reporte está en el Listado Maestro, o nulo si no está. */
export async function reportFormat(
  tx: TenantTransaction,
  key: ReportKey,
): Promise<ReportFormat | null> {
  const { code } = REPORTS[key];
  if (code === null) return null;
  const document = await tx.docDocument.findFirst({ where: { code, deletedAt: null } });
  const version = document === null ? null : await currentVersionOf(tx, document);
  if (version === null) return null;
  const { effectiveDate, publishedAt, versionLabel } = version;
  if (effectiveDate !== null) return { label: versionLabel, date: toCalendarDate(effectiveDate) };
  return publishedAt === null ? null : { label: versionLabel, date: bogotaToday(publishedAt) };
}
