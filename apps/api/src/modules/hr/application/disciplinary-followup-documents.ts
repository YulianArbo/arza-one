import { memoBody, printedDate, reviewBody } from '@arza/templates';

import type { HrDisciplinaryCase, HrDisciplinaryMemo } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { companyIdentity, toCalendarDate } from '../../core/index.js';
import {
  page,
  partyOf,
  sanctionSentence,
  shownDate,
  type DisciplinaryHtml,
} from './disciplinary-documents.js';
import { caseEvidence, reveal } from './disciplinary-views.js';
import { userRefs } from './hr-support.js';

// La respuesta a la impugnación y el memorando de instrucción en HTML, listos para que Gotenberg
// los convierta a PDF con el marco institucional (B51, E6.2, decisión 56). Se arman en la API, que
// puede descifrarlos, apenas la Dirección resuelve o Talento humano emite el memorando.

const REVIEW_FORMAT = {
  code: 'FT-GTH-001',
  name: 'RESPUESTA A LA IMPUGNACIÓN',
  version: '02',
  date: '—',
};
const MEMO_FORMAT = {
  code: 'FT-GTH-001',
  name: 'MEMORANDO DE INSTRUCCIÓN',
  version: '02',
  date: '—',
};

/** Contexto de cifrado: ata el texto a su memorando y su campo. */
export function memoContext(tenantId: string, memoId: string, field: string): string {
  return `hr_disciplinary_memos:${tenantId}:${memoId}:${field}`;
}

async function nameOf(tx: TenantTransaction, userId: string | null, fallback: string) {
  if (userId === null) return fallback;
  return (await userRefs(tx, [userId])).get(userId)?.name ?? fallback;
}

/** Las pruebas que el colaborador aportó con la impugnación. */
async function appealEvidence(tx: TenantTransaction, row: HrDisciplinaryCase): Promise<string[]> {
  const appealedOn = row.appealedOn === null ? null : toCalendarDate(row.appealedOn);
  const evidence = await caseEvidence(tx, row.id);
  return evidence
    .filter(
      (item) => item.party === 'employee' && appealedOn !== null && item.added_on >= appealedOn,
    )
    .map((item) => item.file_name);
}

export async function reviewHtml(
  tx: TenantTransaction,
  cipher: FieldCipher,
  row: HrDisciplinaryCase,
): Promise<DisciplinaryHtml> {
  const outcome =
    row.reviewOutcome === 'confirmed' || row.reviewOutcome === 'modified'
      ? row.reviewOutcome
      : 'revoked';
  const body = reviewBody({
    company: (await companyIdentity(tx)).legalName,
    code: row.code,
    reviewedOn: shownDate(row.reviewedOn),
    employee: await partyOf(tx, row.employeeId),
    decidedOn: shownDate(row.decidedOn),
    appealedOn: shownDate(row.appealedOn),
    appealed: sanctionSentence(row.appealedDecision, row.appealedSuspensionDays, null),
    reasons: reveal(cipher, row, 'appeal', row.appealEncrypted) ?? '',
    evidence: await appealEvidence(tx, row),
    reasoning: reveal(cipher, row, 'review_reasoning', row.reviewReasoningEncrypted) ?? '',
    dismissal: row.appealedDecision === 'dismissal',
    outcome,
    result:
      outcome === 'revoked'
        ? ''
        : sanctionSentence(row.decision, row.suspensionDays, row.suspensionStartsOn),
    signer: await nameOf(tx, row.reviewedBy, 'Dirección'),
  });
  return page(tx, row, REVIEW_FORMAT, body);
}

export async function memoHtml(
  tx: TenantTransaction,
  cipher: FieldCipher,
  row: HrDisciplinaryMemo,
): Promise<DisciplinaryHtml> {
  const open = (field: string, value: string) =>
    cipher.decrypt(value, memoContext(row.tenantId, row.id, field));
  const body = memoBody({
    company: (await companyIdentity(tx)).legalName,
    code: row.code,
    issuedOn: printedDate(toCalendarDate(row.issuedOn)),
    employee: await partyOf(tx, row.employeeId),
    subject: open('subject', row.subjectEncrypted),
    body: open('body', row.bodyEncrypted),
    signer: await nameOf(tx, row.createdBy, 'Talento humano'),
  });
  return page(tx, row, MEMO_FORMAT, body);
}
