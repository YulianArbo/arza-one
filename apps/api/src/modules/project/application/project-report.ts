import { Inject, Injectable } from '@nestjs/common';
import {
  PROJECT_METHODOLOGIES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  REPORT_MAX_ROWS,
  type ReportRange,
} from '@arza/contracts';

import type { AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { dateFilter, rangeText, reportFile, type ReportCell } from '../../core/index.js';
import { projectContexts } from './project-queries.js';
import { visibleProjects } from './project-records.js';
import { summaryView } from './project-views.js';

/** Proyectos en Excel (B52, etapa 6): solo los que la persona puede ver y sin costos internos. */
@Injectable()
export class ProjectReport {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async file(
    caller: { principal: Principal; ability: AppAbility; meta: RequestMeta },
    range: ReportRange,
  ): Promise<ExcelFile> {
    const { principal, ability, meta } = caller;
    return this.database.withTenant(principal, async (tx) => {
      const rows = await projectRows(tx, { principal, ability }, range);
      return reportFile(
        tx,
        { principal, meta, at: this.clock.now() },
        { key: 'projects', filters: `inicio ${rangeText(range)}`, table: { columns, rows } },
      );
    });
  }
}

const LABELS: Readonly<Record<string, string>> = { ...PROJECT_TYPES, ...PROJECT_METHODOLOGIES };

async function projectRows(
  tx: TenantTransaction,
  viewer: { readonly principal: Principal; readonly ability: AppAbility },
  range: ReportRange,
): Promise<ReportCell[][]> {
  const projects = await tx.prjProject.findMany({
    where: {
      deletedAt: null,
      startsOn: dateFilter(range),
      AND: [visibleProjects(viewer.principal, viewer.ability)],
    },
    orderBy: [{ startsOn: 'asc' }, { code: 'asc' }],
    take: REPORT_MAX_ROWS + 1,
  });
  const contexts = await projectContexts(tx, projects);
  return projects.flatMap((project) => {
    const context = contexts.get(project.id);
    if (context === undefined) return [];
    const view = summaryView(project, context);
    return [
      [
        view.code,
        view.name,
        view.party.name,
        view.contract?.code ?? null,
        project.otherDetail ?? LABELS[project.type] ?? project.type,
        LABELS[project.methodology] ?? project.methodology,
        PROJECT_STATUSES[view.status],
        view.starts_on,
        view.ends_on,
        view.manager?.name ?? null,
        project.budgetHours.toFixed(1),
        String(view.progress.percent),
      ],
    ];
  });
}

const columns = [
  { header: 'Código' },
  { header: 'Proyecto' },
  { header: 'Cliente' },
  { header: 'Contrato' },
  { header: 'Tipo' },
  { header: 'Metodología' },
  { header: 'Estado' },
  { header: 'Inicio', kind: 'date' },
  { header: 'Entrega', kind: 'date' },
  { header: 'Líder' },
  { header: 'Horas presupuestadas', kind: 'number' },
  { header: 'Avance', kind: 'percent' },
] as const;
