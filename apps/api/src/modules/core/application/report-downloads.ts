import { Inject, Injectable } from '@nestjs/common';
import {
  REPORTS,
  type ReportDefinition,
  type ReportDownloadsResponse,
  type ReportKey,
} from '@arza/contracts';

import {
  hasPermission,
  hasUnconditionalPermission,
  type AppAbility,
} from '../../../platform/access/ability.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { peopleById } from '../../iam/index.js';

// Historial de descargas de un reporte (B52, etapa 6): cuántas veces, quién, cuándo y con qué
// filtros. Lo ve quien puede descargar ese reporte; quien solo descarga lo suyo ve sus descargas.

const RECENT = 50;

@Injectable()
export class ReportDownloadsUseCase {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async history(
    principal: Principal,
    ability: AppAbility,
    key: ReportKey,
  ): Promise<ReportDownloadsResponse> {
    const { permission, historyPermission = permission }: ReportDefinition = REPORTS[key];
    if (!hasPermission(ability, permission)) throw permissionDenied();
    const everyone = hasUnconditionalPermission(ability, historyPermission);
    return this.database.withTenant(principal, async (tx) => {
      const where = { reportKey: key, ...(!everyone && { downloadedBy: principal.userId }) };
      const [recent, groups] = await Promise.all([
        tx.reportDownload.findMany({ where, orderBy: { downloadedAt: 'desc' }, take: RECENT }),
        tx.reportDownload.groupBy({
          by: ['downloadedBy'],
          where,
          _count: { _all: true },
          _max: { downloadedAt: true },
        }),
      ]);
      const people = await peopleById(
        tx,
        groups.map((group) => group.downloadedBy),
      );
      const nameOf = (id: string) => people.get(id)?.displayName ?? 'Colaborador';
      return {
        total: groups.reduce((sum, group) => sum + group._count._all, 0),
        by_person: byPerson(groups, nameOf),
        data: recent.map((row) => ({
          id: row.id,
          person: nameOf(row.downloadedBy),
          downloaded_at: row.downloadedAt.toISOString(),
          format: row.format === 'csv' ? 'csv' : 'xlsx',
          filters: row.filters,
          row_count: row.rowCount,
        })),
      };
    });
  }
}

interface PersonDownloads {
  readonly downloadedBy: string;
  readonly _count: { readonly _all: number };
  readonly _max: { readonly downloadedAt: Date | null };
}

/** Quien más ha descargado, primero. */
function byPerson(
  groups: readonly PersonDownloads[],
  nameOf: (id: string) => string,
): ReportDownloadsResponse['by_person'] {
  return groups
    .map((group) => ({
      person: nameOf(group.downloadedBy),
      count: group._count._all,
      last_at: (group._max.downloadedAt ?? new Date(0)).toISOString(),
    }))
    .sort((a, b) => b.count - a.count || a.person.localeCompare(b.person, 'es'));
}
