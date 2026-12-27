import {
  CONTRACT_AMENDMENT_KINDS,
  contractAmendmentKindSchema,
  HIRING_SIGNATURE_DAYS,
  type ContractAmendmentKind,
} from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { sendEmploymentSignature } from '../../contract/index.js';
import { addDays, bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { generatedPdf } from './contract-access.js';
import { auditHr, hrConflict, hrNotFound, type HrActor } from './hr-support.js';

// Envío a firma de una prórroga u otrosí: con el PDF propio, al prepararlo (B51); con el formato
// oficial, cuando Talento Humano ya revisó el PDF generado (B52, etapa 4).

interface AmendmentDocument {
  readonly id: string;
  readonly code: string;
  readonly kind: ContractAmendmentKind;
  readonly companySignerId: string;
  readonly pdf: { readonly id: string; readonly sha256: string };
  readonly signBy: string;
  readonly message: string | null;
}

export async function openAmendmentSignature(
  tx: TenantTransaction,
  actor: HrActor,
  base: {
    readonly employee: Pick<HrEmployee, 'partyId' | 'workEmail'>;
    readonly contract: { readonly id: string };
  },
  document: AmendmentDocument,
): Promise<{ readonly id: string; readonly code: string }> {
  return sendEmploymentSignature(tx, actor, {
    contractId: base.contract.id,
    amendment: {
      id: document.id,
      code: document.code,
      title: `${CONTRACT_AMENDMENT_KINDS[document.kind]} del contrato laboral`,
    },
    personId: base.employee.partyId,
    email: base.employee.workEmail,
    companySignerId: document.companySignerId,
    pdf: document.pdf,
    expiresOn: document.signBy,
    message: document.message,
  });
}

/** El otrosí en preparación, todavía vigente, con su PDF ya generado. */
async function reviewedAmendment(
  tx: TenantTransaction,
  target: { readonly employeeId: string; readonly id: string; readonly version: number },
  today: string,
) {
  const row = await tx.hrContractAmendment.findFirst({
    where: { id: target.id, employeeId: target.employeeId, deletedAt: null },
    include: { employee: true },
  });
  if (row === null) throw hrNotFound('La modificación del contrato no existe.');
  if (row.version !== target.version) throw versionConflict();
  if (row.status !== 'preparing') throw hrConflict('La modificación ya no está en preparación.');
  if (row.effectiveOn !== null && toCalendarDate(row.effectiveOn) < today) {
    throw hrConflict('La fecha de efecto ya pasó: anule esta modificación y prepárela de nuevo.');
  }
  const problem = 'El PDF todavía se está generando. Revíselo antes de enviarlo a firma.';
  return { row, pdf: await generatedPdf(tx, row.formRecordId, problem) };
}

/** Envía a firma el otrosí que Talento Humano ya revisó. */
export async function sendReviewedAmendment(
  tx: TenantTransaction,
  actor: HrActor,
  target: { readonly employeeId: string; readonly id: string; readonly version: number },
): Promise<void> {
  const today = bogotaToday(actor.at);
  const { row, pdf } = await reviewedAmendment(tx, target, today);
  const signBy = addDays(today, HIRING_SIGNATURE_DAYS);
  const { id, code, companySignerId, message } = row;
  const kind = contractAmendmentKindSchema.parse(row.kind);
  const envelope = await openAmendmentSignature(
    tx,
    actor,
    { employee: row.employee, contract: { id: row.contractId } },
    { id, code, kind, companySignerId, pdf, signBy, message },
  );
  const { count } = await tx.hrContractAmendment.updateMany({
    where: { id, version: target.version, status: 'preparing' },
    data: {
      status: 'in_signature',
      documentId: pdf.id,
      envelopeId: envelope.id,
      envelopeCode: envelope.code,
      signBy: fromCalendarDate(signBy),
      sentBy: actor.userId,
    },
  });
  if (count !== 1) throw versionConflict();
  await auditHr(tx, actor, {
    action: 'hr.contract.amendment_send',
    entityType: 'hr_contract_amendment',
    entityId: id,
    changes: { status: { from: 'preparing', to: 'in_signature' }, code },
  });
}
