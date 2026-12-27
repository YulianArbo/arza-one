import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_EXPORT_MAX_ROWS, type AuditExportRequest } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { reportFile, type ReportTable } from '../../core/index.js';
import { auditEventsForExport, auditWhere } from '../infrastructure/audit-store.js';
import { exportTooLarge, recordAuditAccess, usedFilters } from './audit-record.js';
import { auditEventViews } from './audit-views.js';

const COLUMNS = [
  { header: 'Posición', kind: 'number' },
  { header: 'Fecha y hora', kind: 'datetime' },
  { header: 'Quién' },
  { header: 'Correo' },
  { header: 'Número de cuenta' },
  { header: 'Acción' },
  { header: 'Tipo de registro' },
  { header: 'Registro' },
  { header: 'Resultado' },
  { header: 'Cambios' },
  { header: 'Dirección IP' },
  { header: 'Correlación' },
  { header: 'Huella' },
] as const;

const ACTORS = { user: 'Persona', system: 'Sistema', anonymous: 'Sin sesión' } as const;

const RESULTS = { success: 'Exitoso', denied: 'Denegado', failure: 'Fallido' } as const;

const FILTER_NAMES: Readonly<Record<string, string>> = {
  from: 'desde',
  to: 'hasta',
  actor_id: 'persona',
  action: 'acción',
  entity_type: 'tipo de registro',
  entity_id: 'registro',
  result: 'resultado',
};

/** Los filtros en palabras; las fechas, en hora de Colombia. */
function filterText(scope: Readonly<Record<string, unknown>>): string {
  const parts = Object.entries(scope).map(([key, value]) => {
    const shown =
      key === 'from' || key === 'to' ? AT.format(new Date(String(value))) : String(value);
    return `${FILTER_NAMES[key] ?? key} ${shown}`;
  });
  return parts.length === 0 ? 'sin filtros' : parts.join(', ');
}

const AT = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  dateStyle: 'short',
  timeStyle: 'short',
});

/**
 * Exportación de la auditoría (audit.event.export, numeral 13.2). Queda en aud_exports y en la
 * propia auditoría. shortcut: se descarga en el acto con un máximo de AUDIT_EXPORT_MAX_ROWS; pasar
 * a segundo plano con archivo guardado cuando exista el servicio de archivos (B14).
 */
@Injectable()
export class AuditExportUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async export(
    principal: Principal,
    filter: AuditExportRequest,
    meta: RequestMeta,
  ): Promise<ExcelFile> {
    const now = this.clock.now();
    return this.database.withTenant(principal, async (tx) => {
      const events = await auditEventsForExport(tx, auditWhere(filter), AUDIT_EXPORT_MAX_ROWS);
      if (events.length > AUDIT_EXPORT_MAX_ROWS) throw exportTooLarge();
      const scope = usedFilters(filter);
      const record = await tx.auditExport.create({
        data: {
          tenantId: principal.tenantId,
          requestedBy: principal.userId,
          scope,
          rowCount: events.length,
          exportedAt: now,
        },
      });
      await recordAuditAccess(
        tx,
        { principal, meta, now },
        {
          action: 'audit.event.export',
          entityType: 'aud_exports',
          entityId: record.id,
          changes: { scope, row_count: events.length },
        },
      );
      return reportFile(
        tx,
        { principal, meta, at: now },
        { key: 'audit', filters: filterText(scope), table: await tableOf(tx, events) },
      );
    });
  }
}

async function tableOf(
  tx: TenantTransaction,
  events: Parameters<typeof auditEventViews>[1],
): Promise<ReportTable> {
  const views = await auditEventViews(tx, events);
  return {
    columns: COLUMNS,
    rows: views.map((event) => [
      String(event.seq),
      event.occurred_at,
      event.actor.display_name ?? ACTORS[event.actor.kind],
      event.actor.email,
      event.actor.account_number,
      event.action,
      event.entity_type,
      event.entity_id,
      RESULTS[event.result],
      JSON.stringify(event.changes),
      event.ip,
      event.correlation_id,
      event.hash,
    ]),
  };
}
