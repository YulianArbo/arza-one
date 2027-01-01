import { Inject, Injectable } from '@nestjs/common';
import {
  REPORTS,
  TRAINING_REPORT_STATUS,
  trainingReportResponseSchema,
  type DownloadLinkResponse,
  type SaveTrainingObservations,
  type TrainingReportResponse,
} from '@arza/contracts';

import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { reportFile } from '../../core/index.js';
import { AttachedFileLinks, reportFormat } from '../../doc/index.js';
import { auditHr, hrConflict, type HrViewer } from './hr-support.js';
import {
  assertOpen,
  internalRow,
  isSeenBy,
  missingTraining,
  requireManaged,
  saveRow,
  type InternalRow,
} from './internal-training-support.js';
import { asLoader, type LoaderContext } from './training-audience.js';
import { reportOf } from './training-report-data.js';
import { reportTable } from './training-report-output.js';
import type { VersionedTarget } from './wellbeing-support.js';

// Informe de una capacitación interna (B53): lo ven quien la cargó y Talento humano. Cambia mientras
// está publicada; al cerrarla queda definitivo y el worker genera su PDF.

const KEY = 'internal_training';

function pdfState(row: InternalRow): 'none' | 'pending' | 'ready' {
  if (row.finalFigures === null) return 'none';
  return row.reportFileId === null ? 'pending' : 'ready';
}

@Injectable()
export class InternalTrainingReports {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get(viewer: HrViewer, id: string): Promise<TrainingReportResponse> {
    return this.seen(viewer, id, async ({ tx, org, row }) => {
      const { title, process, code } = REPORTS[KEY];
      const version = (await reportFormat(tx, KEY))?.label ?? null;
      return trainingReportResponseSchema.parse({
        ...(await reportOf(tx, org, row, this.clock.now())),
        format: { title, process, code, version },
        pdf: pdfState(row),
      });
    });
  }

  async excel(viewer: HrViewer, meta: RequestMeta, id: string): Promise<ExcelFile> {
    return this.seen(viewer, id, async ({ tx, org, row }) => {
      const at = this.clock.now();
      const report = await reportOf(tx, org, row, at);
      const file = await reportFile(
        tx,
        { principal: viewer.principal, meta, at },
        {
          key: KEY,
          filters: `${row.code}, informe ${TRAINING_REPORT_STATUS[report.status].toLowerCase()}`,
          table: reportTable(report),
          format: await reportFormat(tx, KEY),
        },
      );
      await auditHr(
        tx,
        { ...viewer.principal, at, meta },
        {
          action: 'hr.internal_training.export',
          entityType: 'hr_training',
          entityId: row.id,
          changes: { code: row.code, rows: report.people.length },
        },
      );
      return file;
    });
  }

  async pdfLink(viewer: HrViewer, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    return this.seen(viewer, id, async ({ tx, row }) => {
      if (pdfState(row) === 'none') throw hrConflict('El PDF se genera al cerrar la capacitación.');
      if (row.reportFileId === null)
        throw hrConflict('El PDF se está generando. Espere un momento.');
      return this.links.issue(tx, viewer.principal, row.reportFileId, meta);
    });
  }

  /** Las observaciones de quien la dictó, mientras el informe sea provisional. */
  async observe(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    { observations }: SaveTrainingObservations,
  ): Promise<void> {
    const actor = { ...viewer.principal, at: this.clock.now(), meta };
    await asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertOpen(row);
      await saveRow(tx, row, { observations });
      await auditHr(tx, actor, {
        action: 'hr.internal_training.observations',
        entityType: 'hr_training',
        entityId: row.id,
        changes: { code: row.code, has_observations: observations !== null },
      });
    });
  }

  private async seen<T>(
    viewer: HrViewer,
    id: string,
    work: (context: LoaderContext & { readonly row: InternalRow }) => Promise<T>,
  ): Promise<T> {
    return asLoader(this.database, viewer, async (context) => {
      const row = await internalRow(context.tx, id);
      if (!isSeenBy(row, context.loader)) throw missingTraining();
      if (row.stage === 'draft' || row.status === 'cancelled') {
        throw hrConflict('El informe existe desde que la capacitación se publica.');
      }
      return work({ ...context, row });
    });
  }
}
