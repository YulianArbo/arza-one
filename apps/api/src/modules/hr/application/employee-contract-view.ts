import type { ContractPreparation, EmploymentContract } from '@arza/contracts';

import type { HrContract } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  employmentSignatureSnapshot,
  type EmploymentSignatureSnapshot as SignatureSnapshot,
} from '../../contract/index.js';
import { bogotaToday, toCalendarDate } from '../../core/index.js';
import { systemFormPdf } from '../../doc/index.js';
import { managesContract, type Viewer } from './contract-access.js';
import { registeredPdf } from './registration-records.js';

// El contrato laboral como se muestra en la ficha del colaborador (B35, B51 y B52).

/** Firma visible para quien puede ver el expediente o firma el contrato como empresa. */
export async function readableSignature(
  tx: TenantTransaction,
  viewer: Viewer,
  contract: HrContract | null,
): Promise<SignatureSnapshot | null> {
  if (contract === null) return null;
  const envelopeId = contract.envelopeId;
  if (envelopeId === null) return null;
  if (!managesContract(viewer, contract)) return null;
  return employmentSignatureSnapshot(tx, { contractId: contract.id, envelopeId });
}

/**
 * El PDF del contrato: el registrado; mientras se prepara, el generado con el formato oficial; el
 * firmado, o el original si sigue en firma. Null si todavía no hay ninguno.
 */
export async function contractFile(
  tx: TenantTransaction,
  contract: HrContract,
): Promise<string | null> {
  const registered = registeredPdf(contract);
  if (registered !== null) return registered;
  const { id: contractId, envelopeId, formRecordId } = contract;
  if (envelopeId !== null) {
    const signature = await employmentSignatureSnapshot(tx, { contractId, envelopeId });
    return signature === null ? null : (signature.signedFileId ?? signature.documentFileId);
  }
  return formRecordId === null ? null : ((await systemFormPdf(tx, formRecordId))?.fileId ?? null);
}

/** El día en que quedó sellado, o la fecha con que se registró el contrato ya firmado. */
function signedOn(contract: HrContract, sealedAt: Date | null): string | null {
  if (sealedAt !== null) return bogotaToday(sealedAt);
  return contract.signedOn === null ? null : toCalendarDate(contract.signedOn);
}

function isMyTurn(signature: SignatureSnapshot | null, viewer: Viewer): boolean {
  return (
    signature?.status === 'sent' &&
    signature.signers.some(
      (signer) => signer.userId === viewer.principal.userId && signer.status === 'pending',
    )
  );
}

/** El contrato como lo ve quien consulta: el salario, solo con su permiso. */
export function contractView(
  contract: HrContract,
  signature: SignatureSnapshot | null,
  preparation: ContractPreparation | null,
  seesSalary: boolean,
  viewer: Viewer,
): Record<Exclude<keyof EmploymentContract, 'pending_before_signing'>, unknown> {
  const sealedAt = signature?.sealStatus === 'ready' ? signature.completedAt : null;
  return {
    id: contract.id,
    type: contract.type,
    record_code: contract.recordCode,
    envelope_code: contract.envelopeCode,
    starts_on: toCalendarDate(contract.startsOn),
    ends_on: contract.endsOn === null ? null : toCalendarDate(contract.endsOn),
    salary_band: contract.salaryBand,
    salary_band_label: contract.salaryBand,
    salary: seesSalary ? contract.salary.toFixed(2) : null,
    status: sealedAt === null ? contract.status : 'signed',
    signers: signature?.signers.map(({ name, role, status }) => ({ name, role, status })) ?? [],
    // Mientras se prepara no hay plazo: empieza a contar cuando sale a firma.
    sign_by:
      contract.signBy === null || contract.status === 'preparing'
        ? null
        : toCalendarDate(contract.signBy),
    signed_on: signedOn(contract, sealedAt),
    closed_reason: signature?.closedReason ?? contract.closedReason,
    my_turn: isMyTurn(signature, viewer),
    preparation,
    document_available:
      signature !== null || registeredPdf(contract) !== null || preparation?.document === 'ready',
    evidence_available: (signature?.evidenceFileId ?? null) !== null,
    version: contract.version,
  };
}
