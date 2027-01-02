import {
  institutionalFooter,
  institutionalHeader,
  plainIdentity,
  printedDate,
  type DocumentIdentity,
  type Responsible,
} from '@arza/templates';

import type { DocDocument, DocVersion } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  catalogLabels,
  companyIdentity,
  orgChart,
  orgUnitsById,
  positionsById,
  toCalendarDate,
} from '../../core/index.js';
import { activeOccupants, peopleById, positionOfUser } from '../../iam/index.js';
import { lastActorTo } from '../../wf/index.js';
import { VERSION_STATES } from '../domain/doc-flows.js';
import { currentVersionOf } from './designated-documents.js';
import { DOCUMENT_TYPES_CATALOG } from './doc-references.js';

// Encabezado y pie de todo PDF que arma la plataforma (B54, etapa 3): los datos salen del Listado
// Maestro y se imprimen como en los Word oficiales. Un documento que todavía no está en el listado
// usa lo que diga quien lo genera, y lo que falte va con «—».

export interface PrintedFormat {
  readonly code: string;
  readonly name: string;
  readonly version: string;
}

function dateOf(version: DocVersion | null): string | undefined {
  const date = version?.effectiveDate ?? null;
  return date === null ? undefined : printedDate(toCalendarDate(date));
}

async function typeAndProcess(tx: TenantTransaction, document: DocDocument) {
  const labels = await catalogLabels(tx, DOCUMENT_TYPES_CATALOG);
  const { processId } = document;
  const unit =
    processId === null ? undefined : (await orgUnitsById(tx, [processId])).get(processId);
  return {
    type: labels.get(document.docType) ?? 'Documento',
    ...(unit === undefined ? {} : { process: `${unit.name} (${unit.code})` }),
  };
}

/** La fecha de la primera versión que rigió y, si ya hubo otra, la de la vigente. */
async function datesOf(tx: TenantTransaction, version: DocVersion) {
  const first = await tx.docVersion.findFirst({
    where: { documentId: version.documentId, effectiveDate: { not: null }, deletedAt: null },
    orderBy: { number: 'asc' },
  });
  const date = dateOf(first);
  const updated = first?.id === version.id ? undefined : dateOf(version);
  return { ...(date === undefined ? {} : { date }), ...(updated === undefined ? {} : { updated }) };
}

async function responsible(
  tx: TenantTransaction,
  userId: string | null,
): Promise<Responsible | undefined> {
  if (userId === null) return undefined;
  const person = (await peopleById(tx, [userId])).get(userId);
  if (person === undefined) return undefined;
  const positionId = await positionOfUser(tx, userId);
  const position =
    positionId === null ? undefined : (await positionsById(tx, [positionId])).get(positionId);
  return { name: person.displayName ?? person.email, position: position?.name ?? '' };
}

/** Quien ocupa el cargo más alto del organigrama: respondió por los documentos de la carga inicial. */
async function headOfCompany(tx: TenantTransaction): Promise<Responsible | undefined> {
  const { positions } = await orgChart(tx);
  const heads = positions.filter((position) => position.reportsToId === null);
  const occupants = await activeOccupants(
    tx,
    heads.map(({ id }) => id),
  );
  for (const head of heads) {
    const name = occupants.get(head.id)?.[0];
    if (name !== undefined) return { name, position: head.name };
  }
  return undefined;
}

async function responsiblesOf(tx: TenantTransaction, version: DocVersion) {
  if (version.origin === 'import') {
    const head = await headOfCompany(tx);
    return head === undefined ? {} : { prepared: head, reviewed: head, approved: head };
  }
  const reviewer =
    version.workflowInstanceId === null
      ? null
      : await lastActorTo(tx, version.workflowInstanceId, VERSION_STATES.approval);
  const prepared = await responsible(tx, version.createdBy);
  const reviewed = await responsible(tx, reviewer);
  const approved = await responsible(tx, version.approvedBy);
  return {
    ...(prepared === undefined ? {} : { prepared }),
    ...(reviewed === undefined ? {} : { reviewed }),
    ...(approved === undefined ? {} : { approved }),
  };
}

/** Lo que el encabezado y el pie dicen del documento con ese código. */
export async function documentIdentity(
  tx: TenantTransaction,
  printed: PrintedFormat & Partial<DocumentIdentity>,
): Promise<DocumentIdentity> {
  const document = await tx.docDocument.findFirst({
    where: { code: printed.code, deletedAt: null },
  });
  const version = document === null ? null : await currentVersionOf(tx, document);
  if (document === null || version === null) return plainIdentity(printed);
  return plainIdentity({
    ...printed,
    version: version.versionLabel,
    ...(await typeAndProcess(tx, document)),
    ...(await datesOf(tx, version)),
    ...(await responsiblesOf(tx, version)),
  });
}

/** El encabezado y el pie de una página que se convierte a PDF; `reference` es su registro. */
export async function institutionalFrame(
  tx: TenantTransaction,
  printed: PrintedFormat & Partial<DocumentIdentity>,
  reference: string | null,
): Promise<{ readonly header: string; readonly footer: string }> {
  const [identity, company] = [await documentIdentity(tx, printed), await companyIdentity(tx)];
  return {
    header: institutionalHeader(identity, company),
    footer: institutionalFooter(identity, company, reference),
  };
}
