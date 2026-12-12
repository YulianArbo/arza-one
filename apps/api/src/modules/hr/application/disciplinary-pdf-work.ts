import type { Prisma } from '../../../generated/prisma/client.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { storeGeneratedPdf, type FileStorage } from '../../doc/index.js';
import type { DisciplinaryHtml } from './disciplinary-documents.js';
import {
  memoSourceKey,
  readStaged,
  sourceKey,
  type DisciplinaryKind,
} from './disciplinary-staging.js';

// PDF del proceso disciplinario en el worker (B51, decisión 56): convierte la citación, la decisión,
// la respuesta a la impugnación y el memorando que la API dejó listos. Cada pocos segundos toma lo pendiente;
// repetirlo no cambia nada, y si Gotenberg o el almacenamiento fallan, queda para la otra pasada.
// El colaborador solo puede confirmar que recibió la citación cuando su PDF está listo.

export interface DisciplinaryPdfDependencies {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
  readonly storage: Pick<FileStorage, 'read' | 'put' | 'delete'>;
  readonly convertHtml: (document: DisciplinaryHtml) => Promise<Buffer>;
}

export interface DisciplinaryPdfResult {
  readonly citations: number;
  readonly decisions: number;
  readonly reviews: number;
  readonly memos: number;
}

const BATCH = 10;

interface KindSpec {
  readonly pending: Prisma.HrDisciplinaryCaseWhereInput;
  readonly ready: (fileId: string) => Prisma.HrDisciplinaryCaseUpdateManyMutationInput;
  readonly action: string;
  readonly prefix: string;
}

const KINDS: Record<DisciplinaryKind, KindSpec> = {
  citation: {
    pending: { citationPdfStatus: 'pending' },
    ready: (fileId) => ({ citationPdfStatus: 'ready', citationFileId: fileId }),
    action: 'hr.disciplinary.citation_render',
    prefix: 'Citacion',
  },
  decision: {
    pending: { decisionPdfStatus: 'pending' },
    ready: (fileId) => ({ decisionPdfStatus: 'ready', decisionFileId: fileId }),
    action: 'hr.disciplinary.decision_render',
    prefix: 'Decision',
  },
  review: {
    pending: { reviewPdfStatus: 'pending' },
    ready: (fileId) => ({ reviewPdfStatus: 'ready', reviewFileId: fileId }),
    action: 'hr.disciplinary.review_render',
    prefix: 'Respuesta-impugnacion',
  },
};

interface AuditTarget {
  readonly tenantId: string;
  readonly id: string;
  readonly code: string;
  readonly entityType?: string;
}

async function audit(
  tx: TenantTransaction,
  at: Date,
  target: AuditTarget,
  action: string,
  fileId: string,
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: target.tenantId,
    occurredAt: at,
    actor: { kind: 'system' },
    action,
    entityType: target.entityType ?? 'hr_disciplinary_case',
    entityId: target.id,
    result: 'success',
    changes: { code: target.code, file_id: fileId },
    meta: null,
  });
}

/** Convierte un documento pendiente; lo amarra al caso solo si nadie citó o decidió de nuevo. */
async function render(
  deps: DisciplinaryPdfDependencies,
  tenantId: string,
  kind: DisciplinaryKind,
  id: string,
): Promise<boolean> {
  const spec = KINDS[kind];
  const where = { id, deletedAt: null, ...spec.pending };
  const row = await deps.database.withTenant({ tenantId, userId: null }, (tx) =>
    tx.hrDisciplinaryCase.findFirst({ where, select: { code: true, version: true } }),
  );
  if (row === null) return false;
  const key = sourceKey(tenantId, id, kind);
  const content = await deps.convertHtml(await readStaged(deps.storage, key));
  const fileName = `${spec.prefix}-${row.code}.pdf`;
  const stored = await storeGeneratedPdf(
    deps,
    { tenantId, fileName, content },
    async (tx, fileId, at) => {
      const { count } = await tx.hrDisciplinaryCase.updateMany({
        where: { ...where, version: row.version },
        data: spec.ready(fileId),
      });
      if (count === 0) return false;
      await audit(tx, at, { tenantId, id, code: row.code }, spec.action, fileId);
      return true;
    },
  );
  if (stored) await deps.storage.delete(key);
  return stored;
}

/** Convierte un memorando pendiente; repetirlo no cambia nada. */
async function renderMemo(
  deps: DisciplinaryPdfDependencies,
  tenantId: string,
  id: string,
): Promise<boolean> {
  const where = { id, deletedAt: null, pdfStatus: 'pending' };
  const row = await deps.database.withTenant({ tenantId, userId: null }, (tx) =>
    tx.hrDisciplinaryMemo.findFirst({ where, select: { code: true, version: true } }),
  );
  if (row === null) return false;
  const key = memoSourceKey(tenantId, id);
  const content = await deps.convertHtml(await readStaged(deps.storage, key));
  const stored = await storeGeneratedPdf(
    deps,
    { tenantId, fileName: `Memorando-${row.code}.pdf`, content },
    async (tx, fileId, at) => {
      const { count } = await tx.hrDisciplinaryMemo.updateMany({
        where: { ...where, version: row.version },
        data: { pdfStatus: 'ready', fileId },
      });
      if (count === 0) return false;
      const target = { tenantId, id, code: row.code, entityType: 'hr_disciplinary_memo' };
      await audit(tx, at, target, 'hr.disciplinary.memo_render', fileId);
      return true;
    },
  );
  if (stored) await deps.storage.delete(key);
  return stored;
}

async function pendingOf(deps: DisciplinaryPdfDependencies, tenantId: string) {
  return deps.database.withTenant({ tenantId, userId: null }, async (tx) => {
    const ids = async (kind: DisciplinaryKind) =>
      tx.hrDisciplinaryCase.findMany({
        where: { deletedAt: null, ...KINDS[kind].pending },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: BATCH,
      });
    const memos = await tx.hrDisciplinaryMemo.findMany({
      where: { deletedAt: null, pdfStatus: 'pending' },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: BATCH,
    });
    return {
      citation: await ids('citation'),
      decision: await ids('decision'),
      review: await ids('review'),
      memos,
    };
  });
}

/** Convierte cada pendiente y cuenta los que quedaron listos. */
async function renderAll(
  rows: readonly { readonly id: string }[],
  run: (id: string) => Promise<boolean>,
): Promise<number> {
  let done = 0;
  for (const { id } of rows) if (await run(id)) done += 1;
  return done;
}

const TOTAL_OF = { citation: 'citations', decision: 'decisions', review: 'reviews' } as const;

/** Convierte los documentos y memorandos pendientes de todas las empresas. */
export async function renderDisciplinaryPdfs(
  deps: DisciplinaryPdfDependencies,
): Promise<DisciplinaryPdfResult> {
  const tenants = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ id: string }[]>`SELECT hr_tenants_with_disciplinary_pdfs()::text AS id`,
  );
  const totals = { citations: 0, decisions: 0, reviews: 0, memos: 0 };
  for (const { id: tenantId } of tenants) {
    const pending = await pendingOf(deps, tenantId);
    for (const kind of ['citation', 'decision', 'review'] as const) {
      totals[TOTAL_OF[kind]] += await renderAll(pending[kind], (id) =>
        render(deps, tenantId, kind, id),
      );
    }
    totals.memos += await renderAll(pending.memos, (id) => renderMemo(deps, tenantId, id));
  }
  return totals;
}
