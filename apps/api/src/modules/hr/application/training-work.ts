import { trainingReportSchema } from '@arza/contracts';
import { institutionalFooter, institutionalHeader, printPage } from '@arza/templates';

import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import { companyIdentity } from '../../core/index.js';
import { reportFormat, storeGeneratedPdf, type FileStorage } from '../../doc/index.js';
import { lockTraining } from './internal-training-support.js';
import { settleAttempts } from './training-quiz-support.js';
import { reportBody, reportIdentity } from './training-report-output.js';

// Capacitaciones internas en el worker (B53): califica los intentos que se quedaron sin tiempo y
// genera el PDF del informe de cada capacitación cerrada. Cada pocos segundos toma lo pendiente;
// repetirlo no cambia nada, y si Gotenberg o el almacenamiento fallan, queda para otra pasada.

interface TrainingHtml {
  readonly index: string;
  readonly header: string;
  readonly footer: string;
  readonly landscape: boolean;
}

export interface TrainingWorkDependencies {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
  readonly storage: Pick<FileStorage, 'read' | 'put' | 'delete'>;
  readonly convertHtml: (document: TrainingHtml) => Promise<Buffer>;
}

export interface TrainingWorkResult {
  readonly attempts: number;
  readonly reports: number;
}

const BATCH = 10;

async function settleTenant(deps: TrainingWorkDependencies, tenantId: string): Promise<number> {
  const at = deps.clock.now();
  const scope = { tenantId, userId: null };
  const expired = { submittedAt: null, deletedAt: null, expiresAt: { lte: at } };
  const trainings = await deps.database.withTenant(scope, (tx) =>
    tx.hrTraining.findMany({ where: { attempts: { some: expired } }, take: BATCH }),
  );
  let settled = 0;
  for (const training of trainings) {
    settled += await deps.database.withTenant(scope, async (tx) => {
      await lockTraining(tx, training.id);
      return settleAttempts(tx, training, at);
    });
  }
  return settled;
}

const PENDING = { stage: 'closed', reportFileId: null, deletedAt: null } as const;

/** El informe guardado al cerrar, con el encabezado de la empresa. */
async function reportHtml(
  deps: TrainingWorkDependencies,
  tenantId: string,
  id: string,
): Promise<{ readonly code: string; readonly html: TrainingHtml } | null> {
  return deps.database.withTenant({ tenantId, userId: null }, async (tx) => {
    const row = await tx.hrTraining.findFirst({ where: { id, ...PENDING } });
    const report = trainingReportSchema.safeParse(row?.finalFigures);
    if (row === null || !report.success) return null;
    const { code } = row;
    const company = await companyIdentity(tx);
    const format = await reportFormat(tx, 'internal_training');
    const html = {
      index: printPage(`Informe de capacitación ${code}`, reportBody(report.data)),
      header: institutionalHeader(reportIdentity(format), company),
      footer: institutionalFooter(company, code),
      landscape: true,
    };
    return { code, html };
  });
}

/** Genera el PDF con las cifras guardadas; lo amarra solo si aún no tenía. */
async function renderReport(
  deps: TrainingWorkDependencies,
  tenantId: string,
  id: string,
): Promise<boolean> {
  const source = await reportHtml(deps, tenantId, id);
  if (source === null) return false;
  const { code, html } = source;
  const content = await deps.convertHtml(html);
  const file = { tenantId, fileName: `Informe-de-capacitacion-${code}.pdf`, content };
  return storeGeneratedPdf(deps, file, async (tx, fileId, at) => {
    const { count } = await tx.hrTraining.updateMany({
      where: { id, ...PENDING },
      data: { reportFileId: fileId },
    });
    if (count === 0) return false;
    await recordAuditEvent(tx, {
      tenantId,
      occurredAt: at,
      actor: { kind: 'system' },
      action: 'hr.internal_training.report_render',
      entityType: 'hr_training',
      entityId: id,
      result: 'success',
      changes: { code, file_id: fileId },
      meta: null,
    });
    return true;
  });
}

async function pendingReports(
  deps: TrainingWorkDependencies,
  tenantId: string,
): Promise<{ readonly id: string }[]> {
  return deps.database.withTenant(
    { tenantId, userId: null },
    (tx) =>
      tx.$queryRaw<{ id: string }[]>`
      SELECT id::text AS id FROM hr_trainings
      WHERE stage = 'closed' AND final_figures IS NOT NULL AND report_file_id IS NULL
        AND deleted_at IS NULL
      ORDER BY id LIMIT ${BATCH}`,
  );
}

/** Atiende lo pendiente de todas las empresas. */
export async function runTrainingWork(deps: TrainingWorkDependencies): Promise<TrainingWorkResult> {
  const at = deps.clock.now();
  const tenants = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ id: string }[]>`SELECT hr_tenants_with_training_work(${at})::text AS id`,
  );
  let attempts = 0;
  let reports = 0;
  for (const { id: tenantId } of tenants) {
    attempts += await settleTenant(deps, tenantId);
    for (const { id } of await pendingReports(deps, tenantId)) {
      if (await renderReport(deps, tenantId, id)) reports += 1;
    }
  }
  return { attempts, reports };
}
