import { HttpStatus } from '@nestjs/common';
import {
  REPORT_ERROR_CODES,
  REPORT_MAX_ROWS,
  REPORTS,
  type ReportKey,
  type ReportRange,
} from '@arza/contracts';
import {
  excelReport,
  printedDate,
  type ReportCell,
  type ReportColumn,
  type ReportSection,
} from '@arza/templates';

import type { Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { peopleById } from '../../iam/index.js';
import { bogotaToday, fromCalendarDate } from '../domain/calendar-date.js';
import { companyIdentity } from './company-identity.js';
import { auditCore } from './core-audit.js';

// Reporte en Excel con el formato institucional y su registro de descarga (B52, etapa 6). Cada
// módulo arma sus filas; aquí se ponen el encabezado oficial, el tope de filas, el historial de
// descargas y la auditoría, siempre en la transacción de quien descarga.

export interface ReportActor {
  readonly principal: Pick<Principal, 'tenantId' | 'userId'>;
  readonly meta: RequestMeta;
  readonly at: Date;
}

export type { ReportCell };

export interface ReportTable {
  readonly columns: readonly ReportColumn[];
  readonly rows: readonly (readonly ReportCell[])[];
  readonly totals?: readonly ReportCell[];
  readonly sections?: readonly ReportSection[];
}

/** Las columnas en orden, con el tipo de las que no son texto. */
export function reportColumns<T extends string>(
  headers: readonly T[],
  kinds: Partial<Record<T, ReportColumn['kind']>>,
): ReportColumn[] {
  return headers.map((header) => ({ header, kind: kinds[header] ?? 'text' }));
}

/** Versión vigente del formato en el Listado Maestro; la fecha va como AAAA-MM-DD. */
export interface ReportFormat {
  readonly label: string;
  readonly date: string;
}

export interface ReportRequest {
  readonly key: ReportKey;
  readonly table: ReportTable;
  /** Filtros aplicados, en palabras: van en el archivo y en el historial. */
  readonly filters: string;
  readonly format?: ReportFormat | null;
}

function tooLarge(): AppError {
  return new AppError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    REPORT_ERROR_CODES.tooLarge,
    `El reporte tiene más de ${String(REPORT_MAX_ROWS)} filas. Acote los filtros y vuelva a intentar.`,
  );
}

function bogotaDateTime(at: Date): string {
  const time = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  return `${printedDate(bogotaToday(at))} ${time}`;
}

/** «RE-FIN-008-libro-de-caja-menor-2026-12-26.xlsx»: sin tildes, para cualquier equipo. */
function fileNameOf(key: ReportKey, at: Date): string {
  const { code, title } = REPORTS[key];
  const slug = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '');
  return `${[code, slug, bogotaToday(at)].filter((part) => part !== null).join('-')}.xlsx`;
}

export interface ReportDownloadRecord {
  readonly key: ReportKey;
  readonly format: 'xlsx' | 'csv';
  readonly filters: string;
  readonly rowCount: number;
}

/**
 * «export» entra en la alerta de exportación masiva (B44). Los demás reportes ya dejan su propio
 * evento «export» en su módulo: aquí van como «download» para no alertar dos veces.
 */
function actionOf({ key, format }: ReportDownloadRecord): string {
  const ownEvent = format === 'csv' || !REPORTS[key].path.startsWith('/v1/reports/');
  return ownEvent ? 'core.report.download' : 'core.report.export';
}

/** Deja la descarga en el historial y en la auditoría. */
export async function recordReportDownload(
  tx: TenantTransaction,
  actor: ReportActor,
  download: ReportDownloadRecord,
): Promise<void> {
  const { tenantId, userId } = actor.principal;
  const row = await tx.reportDownload.create({
    data: {
      tenantId,
      reportKey: download.key,
      format: download.format,
      filters: download.filters,
      rowCount: download.rowCount,
      downloadedBy: userId,
      downloadedAt: actor.at,
    },
  });
  const changes: Prisma.InputJsonObject = {
    report: download.key,
    format: download.format,
    filters: download.filters,
    rows: download.rowCount,
  };
  await auditCore(
    tx,
    { context: { tenantId, userId }, meta: actor.meta, at: actor.at },
    {
      action: actionOf(download),
      entityType: 'core_report_downloads',
      entityId: row.id,
      changes,
    },
  );
}

/** El reporte en Excel, con el encabezado oficial de la empresa. */
export async function reportFile(
  tx: TenantTransaction,
  actor: ReportActor,
  request: ReportRequest,
): Promise<ExcelFile> {
  const { key, table, filters, format = null } = request;
  if (table.rows.length > REPORT_MAX_ROWS) throw tooLarge();
  const { userId } = actor.principal;
  const { legalName } = await companyIdentity(tx);
  const person = (await peopleById(tx, [userId])).get(userId);
  const { title, process, code } = REPORTS[key];
  const content = excelReport({
    ...table,
    title,
    process,
    code,
    version: format === null ? null : { label: format.label, date: printedDate(format.date) },
    companyName: legalName,
    filters,
    generatedBy: person?.displayName ?? 'Colaborador',
    generatedAt: bogotaDateTime(actor.at),
  });
  await recordReportDownload(tx, actor, {
    key,
    format: 'xlsx',
    filters,
    rowCount: table.rows.length,
  });
  return { fileName: fileNameOf(key, actor.at), content };
}

/** Los filtros de fechas, en palabras. */
export function rangeText(range: ReportRange): string {
  const from = range.from === undefined ? null : `desde el ${printedDate(range.from)}`;
  const to = range.to === undefined ? null : `hasta el ${printedDate(range.to)}`;
  const parts = [from, to].filter((part) => part !== null);
  return parts.length === 0 ? 'todas las fechas' : parts.join(' ');
}

/** Los filtros de fechas, para una columna de fecha. */
export function dateFilter(range: ReportRange): { gte?: Date; lte?: Date } {
  return {
    ...(range.from !== undefined && { gte: fromCalendarDate(range.from) }),
    ...(range.to !== undefined && { lte: fromCalendarDate(range.to) }),
  };
}

const MONTH = new Intl.DateTimeFormat('es-CO', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** «2026-12» como «diciembre de 2026». */
export function monthText(period: string): string {
  return MONTH.format(fromCalendarDate(`${period}-01`));
}
