import { Inject, Injectable } from '@nestjs/common';
import {
  COOKIE_CATEGORIES,
  PRIVACY_INCIDENT_STATUSES,
  PRIVACY_REQUEST_CHANNELS,
  PRIVACY_REQUEST_KINDS,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_RIGHTS,
  type CookieCategory,
  type CookieConsentListResponse,
  type CookieConsentQuery,
  type CookieReport,
} from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  addDays,
  bogotaStartOf,
  reportFile,
  toCalendarDate,
  type ReportCell,
} from '../../core/index.js';
import { actorOf, auditPrivacy } from './privacy-support.js';

// Informes de Privacidad (B42): las elecciones de cookies del sitio con su resumen, y los registros
// de solicitudes de titulares y de incidentes en Excel. Descargar un registro queda en la
// auditoría: lleva datos personales.

function rangeOf(query: Pick<CookieConsentQuery, 'from' | 'to'>): Prisma.DateTimeFilter {
  return { gte: bogotaStartOf(query.from), lt: bogotaStartOf(addDays(query.to, 1)) };
}

function label(map: Readonly<Record<string, string>>, key: string): string {
  return map[key] ?? key;
}

function dayOf(date: Date | null): string | null {
  return date === null ? null : toCalendarDate(date);
}

function timeOf(date: Date | null): string | null {
  return date === null ? null : date.toISOString();
}

const REQUEST_COLUMNS = [
  { header: 'Código' },
  { header: 'Tipo' },
  { header: 'Derecho' },
  { header: 'Canal' },
  { header: 'Titular' },
  { header: 'Recibida', kind: 'datetime' },
  { header: 'Fecha límite', kind: 'date' },
  { header: 'Prórroga' },
  { header: 'Estado' },
  { header: 'Respondida', kind: 'datetime' },
  { header: 'Cerrada', kind: 'datetime' },
] as const;

const INCIDENT_COLUMNS = [
  { header: 'Código' },
  { header: 'Incidente' },
  { header: 'Detectado', kind: 'datetime' },
  { header: 'Titulares afectados', kind: 'number' },
  { header: 'Tipos de datos' },
  { header: 'Fecha límite SIC', kind: 'date' },
  { header: 'Reportado a la SIC', kind: 'date' },
  { header: 'Radicado SIC' },
  { header: 'Titulares informados', kind: 'date' },
  { header: 'Estado' },
  { header: 'Medidas', kind: 'number' },
] as const;

@Injectable()
export class PrivacyReportsUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async cookieConsents(
    principal: Principal,
    query: CookieConsentQuery,
  ): Promise<CookieConsentListResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.privacyCookieConsent.findMany({
        where: {
          decidedAt: rangeOf(query),
          ...(query.cursor === undefined ? {} : { id: { lt: query.cursor } }),
        },
        orderBy: { id: 'desc' },
        take: query.limit + 1,
      });
      const page = rows.slice(0, query.limit);
      const last = page.at(-1);
      return {
        data: page.map((row) => ({
          id: row.id,
          decided_at: row.decidedAt.toISOString(),
          policy_version: row.policyVersion,
          categories: row.categories.filter(
            (item): item is CookieCategory => item in COOKIE_CATEGORIES,
          ),
          ip_truncated: row.ipTruncated,
          visitor: row.visitorId.slice(0, 8),
        })),
        next_cursor: rows.length > query.limit && last !== undefined ? last.id : null,
      };
    });
  }

  async cookieReport(principal: Principal, query: CookieConsentQuery): Promise<CookieReport> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.privacyCookieConsent.findMany({
        where: { decidedAt: rangeOf(query) },
        select: { categories: true, policyVersion: true },
      });
      const categories = Object.keys(COOKIE_CATEGORIES) as CookieCategory[];
      const versions = new Map<number, number>();
      for (const row of rows)
        versions.set(row.policyVersion, (versions.get(row.policyVersion) ?? 0) + 1);
      return {
        from: query.from,
        to: query.to,
        total: rows.length,
        only_necessary: rows.filter((row) => row.categories.every((item) => item === 'necessary'))
          .length,
        by_category: categories.map((category) => ({
          category,
          count: rows.filter((row) => row.categories.includes(category)).length,
        })),
        by_version: [...versions.entries()]
          .sort(([a], [b]) => a - b)
          .map(([policy_version, count]) => ({ policy_version, count })),
      };
    });
  }

  /** Registro de solicitudes de titulares en Excel. */
  async requestsFile(principal: Principal, meta: RequestMeta): Promise<ExcelFile> {
    const actor = actorOf(principal, meta, this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.privacyRequest.findMany({
        where: { deletedAt: null },
        orderBy: { receivedAt: 'asc' },
      });
      const lines: ReportCell[][] = rows.map((row) => [
        row.code,
        label(PRIVACY_REQUEST_KINDS, row.kind),
        label(PRIVACY_RIGHTS, row.right),
        label(PRIVACY_REQUEST_CHANNELS, row.channel),
        row.requesterName,
        timeOf(row.receivedAt),
        row.dueOn === null ? 'Suspendido' : dayOf(row.dueOn),
        row.extendedAt === null ? 'No' : 'Sí',
        label(PRIVACY_REQUEST_STATUSES, row.status),
        timeOf(row.respondedAt),
        timeOf(row.closedAt),
      ]);
      await auditPrivacy(tx, actor, {
        action: 'privacy.request.export_register',
        entityType: 'prv_request',
        entityId: actor.tenantId,
        changes: { rows: rows.length },
      });
      return reportFile(
        tx,
        { principal, meta, at: actor.at },
        {
          key: 'privacy_requests',
          filters: 'todo el registro',
          table: { columns: REQUEST_COLUMNS, rows: lines },
        },
      );
    });
  }

  /** Registro de incidentes y de sus reportes en Excel. */
  async incidentsFile(principal: Principal, meta: RequestMeta): Promise<ExcelFile> {
    const actor = actorOf(principal, meta, this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.privacyIncident.findMany({
        where: { deletedAt: null },
        include: { measures: { where: { deletedAt: null } } },
        orderBy: { detectedAt: 'asc' },
      });
      const lines: ReportCell[][] = rows.map((row) => [
        row.code,
        row.title,
        timeOf(row.detectedAt),
        String(row.affectedCount),
        row.dataCategories.join(', '),
        dayOf(row.sicDueOn),
        dayOf(row.reportedOn),
        row.sicReference,
        dayOf(row.holdersNotifiedOn),
        label(PRIVACY_INCIDENT_STATUSES, row.status),
        String(row.measures.length),
      ]);
      await auditPrivacy(tx, actor, {
        action: 'privacy.incident.export_register',
        entityType: 'prv_incident',
        entityId: actor.tenantId,
        changes: { rows: rows.length },
      });
      return reportFile(
        tx,
        { principal, meta, at: actor.at },
        {
          key: 'privacy_incidents',
          filters: 'todo el registro',
          table: { columns: INCIDENT_COLUMNS, rows: lines },
        },
      );
    });
  }
}
