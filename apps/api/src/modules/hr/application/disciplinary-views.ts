import {
  caseFaultSchema,
  disciplinaryCaseSchema,
  disciplinarySummarySchema,
  ownDisciplinaryCaseSchema,
  type CaseFault,
  type DisciplinaryCase,
  type DisciplinaryDocument,
  type DisciplinaryEvidence,
  type DisciplinarySummary,
  type OwnDisciplinaryCase,
} from '@arza/contracts';

import type { HrDisciplinaryCase } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { toCalendarDate } from '../../core/index.js';
import { attachedFiles } from '../../doc/index.js';
import { employeeRefsById } from './hr-support.js';
import { appealDeadline } from './disciplinary-sanctions.js';

// Lo que se muestra de un proceso disciplinario (B36, decisión 8; B51, E6.1). Los hechos, los
// descargos, la motivación, el acompañamiento y los ajustes van cifrados en la base: se descifran
// solo para quien puede verlos, y cada lectura queda registrada en la auditoría (numeral 12.4). El
// colaborador ve las faltas imputadas, todas las pruebas y los documentos de su caso, no las notas
// internas de Talento humano.

/** El contexto ata el texto cifrado a su caso y su campo: copiado a otra fila no descifra. */
export function disciplinaryContext(tenantId: string, caseId: string, field: string): string {
  return `hr_disciplinary_cases:${tenantId}:${caseId}:${field}`;
}

/** El archivo de cada documento del caso. */
export const DOCUMENT_FILES = {
  citation: 'citationFileId',
  hearing_record: 'hearingRecordFileId',
  decision: 'decisionFileId',
  notice_receipt: 'noticeReceiptFileId',
  review: 'reviewFileId',
} as const satisfies Record<DisciplinaryDocument, keyof HrDisciplinaryCase>;

function dateOrNull(value: Date | null): string | null {
  return value === null ? null : toCalendarDate(value);
}

function summaryOf(row: HrDisciplinaryCase, name: string): DisciplinarySummary {
  return disciplinarySummarySchema.parse({
    id: row.id,
    code: row.code,
    employee: { id: row.employeeId, name },
    status: row.status,
    opened_on: toCalendarDate(row.openedOn),
    hearing_on: dateOrNull(row.hearingOn),
    decided_on: dateOrNull(row.decidedOn),
    decision: row.decision,
    appeal_status: row.appealStatus,
    version: row.version,
  });
}

export async function disciplinarySummaries(
  tx: TenantTransaction,
  rows: readonly HrDisciplinaryCase[],
): Promise<DisciplinarySummary[]> {
  const names = await employeeRefsById(
    tx,
    rows.map(({ employeeId }) => employeeId),
  );
  return rows.map((row) => summaryOf(row, names.get(row.employeeId)?.name ?? 'Colaborador'));
}

/** Descifra un campo del caso. */
export function reveal(
  cipher: FieldCipher,
  row: HrDisciplinaryCase,
  field: string,
  value: string | null,
): string | null {
  return value === null
    ? null
    : cipher.decrypt(value, disciplinaryContext(row.tenantId, row.id, field));
}

/** Faltas imputadas, en el orden del reglamento. */
export async function caseFaults(tx: TenantTransaction, caseId: string): Promise<CaseFault[]> {
  const rows = await tx.hrDisciplinaryCaseFault.findMany({
    where: { caseId, deletedAt: null },
    include: { fault: true },
    orderBy: { fault: { article: 'asc' } },
  });
  return rows.map((row) =>
    caseFaultSchema.parse({
      id: row.fault.id,
      article: row.fault.article,
      description: row.fault.description,
      severity: row.fault.severity,
      sanctions: row.fault.sanctions,
      proven: row.proven,
    }),
  );
}

export async function caseEvidence(
  tx: TenantTransaction,
  caseId: string,
): Promise<DisciplinaryEvidence[]> {
  const rows = await tx.hrDisciplinaryEvidence.findMany({
    where: { caseId, deletedAt: null },
    orderBy: [{ addedOn: 'asc' }, { id: 'asc' }],
  });
  const files = await attachedFiles(
    tx,
    rows.map((row) => row.fileId),
  );
  return rows.map((row) => ({
    id: row.id,
    party: row.party === 'employee' ? 'employee' : 'company',
    file_name: files.get(row.fileId)?.file_name ?? 'Archivo no disponible',
    added_on: toCalendarDate(row.addedOn),
  }));
}

function documentsOf(row: HrDisciplinaryCase): DisciplinaryDocument[] {
  const documents: DisciplinaryDocument[] = [];
  for (const [document, field] of Object.entries(DOCUMENT_FILES)) {
    if (row[field] !== null) documents.push(document as DisciplinaryDocument);
  }
  return documents;
}

/** Lo que ven Talento humano y el colaborador desde la citación. */
async function citedFields(tx: TenantTransaction, cipher: FieldCipher, row: HrDisciplinaryCase) {
  return {
    facts: reveal(cipher, row, 'facts', row.factsEncrypted),
    faults: await caseFaults(tx, row.id),
    cited_on: dateOrNull(row.citedOn),
    hearing_time: row.hearingTime,
    hearing_place: row.hearingPlace,
    notified_on: dateOrNull(row.notifiedOn),
    notified_via: row.notifiedVia,
    written_defense: reveal(cipher, row, 'written_defense', row.writtenDefenseEncrypted),
    hearing_mode: row.hearingMode,
    evidence: await caseEvidence(tx, row.id),
    documents: documentsOf(row),
    suspension_days: row.suspensionDays,
    suspension_starts_on: dateOrNull(row.suspensionStartsOn),
    reasoning: reveal(cipher, row, 'reasoning', row.reasoningEncrypted),
    ...(await appealFields(tx, cipher, row)),
  };
}

/** La impugnación y su respuesta (B51, E6.2, decisión 55). */
async function appealFields(tx: TenantTransaction, cipher: FieldCipher, row: HrDisciplinaryCase) {
  return {
    appeal_until: row.appealStatus === 'none' ? await appealDeadline(tx, row) : null,
    appeal: reveal(cipher, row, 'appeal', row.appealEncrypted),
    appealed_on: dateOrNull(row.appealedOn),
    appealed_decision: row.appealedDecision,
    appealed_suspension_days: row.appealedSuspensionDays,
    review_outcome: row.reviewOutcome,
    reviewed_on: dateOrNull(row.reviewedOn),
    review_reasoning: reveal(cipher, row, 'review_reasoning', row.reviewReasoningEncrypted),
  };
}

/** El caso completo, para Talento humano. */
export async function fullCase(
  tx: TenantTransaction,
  cipher: FieldCipher,
  row: HrDisciplinaryCase,
  name: string,
): Promise<DisciplinaryCase> {
  return disciplinaryCaseSchema.parse({
    ...summaryOf(row, name),
    ...(await citedFields(tx, cipher, row)),
    statement: reveal(cipher, row, 'statement', row.statementEncrypted),
    union_representatives: reveal(cipher, row, 'union', row.unionRepresentativesEncrypted),
    adjustments: reveal(cipher, row, 'adjustments', row.adjustmentsEncrypted),
  });
}

/** Lo que ve el colaborador de su caso: no el resumen de descargos ni las notas internas. */
export async function ownCase(
  tx: TenantTransaction,
  cipher: FieldCipher,
  row: HrDisciplinaryCase,
  name: string,
): Promise<OwnDisciplinaryCase> {
  return ownDisciplinaryCaseSchema.parse({
    ...summaryOf(row, name),
    ...(await citedFields(tx, cipher, row)),
  });
}
