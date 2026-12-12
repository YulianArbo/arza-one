import {
  CONTRACT_AMENDMENT_KINDS,
  HIRING_SIGNATURE_DAYS,
  OPEN_AMENDMENT_STATUSES,
  type ContractAmendmentChange,
  type ContractAmendmentCreated,
  type PrepareContractAmendment,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import { Prisma, type HrContract, type HrEmployee } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import { sendEmploymentSignature } from '../../contract/index.js';
import {
  addDays,
  bogotaToday,
  fromCalendarDate,
  isActiveCatalogCode,
  nextBusinessCode,
  toCalendarDate,
} from '../../core/index.js';
import { attachablePdfForSignature } from '../../doc/index.js';
import { AMENDMENTS, AMENDMENT_SEQUENCE } from './amendment-records.js';
import { latestContract } from './contract-access.js';
import { SALARY_BANDS } from './employee-records.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, lockKey, type HrActor } from './hr-support.js';
import { assertAssignablePosition } from './position-records.js';

// Preparación de una prórroga u otrosí (B51, E4.2). Talento Humano adjunta el PDF y elige a la
// persona de la Dirección; la modificación sale a firma del colaborador (con su correo de trabajo)
// y luego de la empresa. No exige los ítems 1 a 8 de la historia laboral (decisión 23).

const SIGNED_CONTRACTS: readonly string[] = ['signed', 'registered'];

interface Target {
  readonly employeeId: string;
  readonly key: string;
}

interface Base {
  readonly employee: HrEmployee;
  readonly contract: HrContract;
  readonly today: string;
}

/** La misma petición repetida devuelve lo que ya se preparó. */
async function replayed(
  tx: TenantTransaction,
  actor: HrActor,
  target: Target,
): Promise<ContractAmendmentCreated | null> {
  const row = await tx.hrContractAmendment.findUnique({
    where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: target.key } },
  });
  if (row === null) return null;
  if (row.employeeId !== target.employeeId || row.createdBy !== actor.userId) {
    throw idempotencyKeyReused();
  }
  return { id: row.id, code: row.code };
}

/** Colaborador activo con su contrato firmado o registrado, sin otra modificación abierta. */
async function amendableBase(tx: TenantTransaction, actor: HrActor, employeeId: string) {
  const employee = await tx.hrEmployee.findFirst({ where: { id: employeeId, deletedAt: null } });
  if (employee === null) throw hrNotFound('El colaborador no existe.');
  if (employee.status !== 'active') {
    throw hrConflict('Solo se modifica el contrato de un colaborador vinculado.');
  }
  const contract = await latestContract(tx, employeeId);
  if (contract === null || !SIGNED_CONTRACTS.includes(contract.status)) {
    throw hrConflict('El colaborador necesita un contrato firmado o registrado.');
  }
  const open = await tx.hrContractAmendment.count({
    where: { employeeId, status: { in: [...OPEN_AMENDMENT_STATUSES] }, deletedAt: null },
  });
  if (open > 0) {
    throw hrConflict('El colaborador ya tiene una prórroga u otrosí en curso. Termínela primero.');
  }
  return { employee, contract, today: bogotaToday(actor.at) };
}

function assertExtension(base: Base, newEndsOn: string): void {
  const { contract } = base;
  if (contract.type !== 'fixed' || contract.endsOn === null) {
    throw hrConflict('Solo se prorroga un contrato a término fijo.');
  }
  if (newEndsOn <= toCalendarDate(contract.endsOn)) {
    throw hrInvalid('La nueva terminación debe ser posterior a la actual.');
  }
}

function assertEffectiveDate(base: Base, effectiveOn: string): void {
  if (effectiveOn < base.today) throw hrInvalid('La fecha de efecto no puede ser anterior a hoy.');
}

async function assertPositionSalary(
  tx: TenantTransaction,
  base: Base,
  input: Extract<ContractAmendmentChange, { kind: 'position_salary' }>,
): Promise<void> {
  assertEffectiveDate(base, input.effective_on);
  await assertAssignablePosition(tx, input.position_id);
  if (!new Prisma.Decimal(input.salary).gt(0))
    throw hrInvalid('Escriba un salario mayor que cero.');
  if (!(await isActiveCatalogCode(tx, SALARY_BANDS, input.salary_band))) {
    throw hrInvalid('Elija una banda de la lista «Bandas salariales».');
  }
}

async function assertChange(
  tx: TenantTransaction,
  base: Base,
  input: ContractAmendmentChange,
): Promise<void> {
  if (input.kind === 'extension') {
    assertExtension(base, input.new_ends_on);
    return;
  }
  if (input.kind === 'position_salary') {
    await assertPositionSalary(tx, base, input);
    return;
  }
  assertEffectiveDate(base, input.effective_on);
  if (input.work_mode === base.employee.workMode) {
    throw hrInvalid('Elija una modalidad distinta de la actual.');
  }
}

/** Los valores nuevos según el tipo; los anteriores se guardan al aplicar. */
function newValues(input: ContractAmendmentChange) {
  if (input.kind === 'extension') return { newEndsOn: fromCalendarDate(input.new_ends_on) };
  if (input.kind === 'work_mode') {
    return { effectiveOn: fromCalendarDate(input.effective_on), newWorkMode: input.work_mode };
  }
  return {
    effectiveOn: fromCalendarDate(input.effective_on),
    newPositionId: input.position_id,
    newSalaryBand: input.salary_band,
    newSalary: new Prisma.Decimal(input.salary),
  };
}

async function sendToSign(
  tx: TenantTransaction,
  actor: HrActor,
  base: Base,
  document: { readonly id: string; readonly code: string; readonly signBy: string },
  input: PrepareContractAmendment & { readonly pdf: { id: string; sha256: string } },
) {
  return sendEmploymentSignature(tx, actor, {
    contractId: base.contract.id,
    amendment: {
      id: document.id,
      code: document.code,
      title: `${CONTRACT_AMENDMENT_KINDS[input.change.kind]} del contrato laboral`,
    },
    personId: base.employee.partyId,
    email: base.employee.workEmail,
    companySignerId: input.company_signer_id,
    pdf: input.pdf,
    expiresOn: document.signBy,
    message: input.message,
  });
}

interface Prepared {
  readonly id: string;
  readonly code: string;
  readonly signBy: string;
  readonly pdfId: string;
  readonly envelope: { readonly id: string; readonly code: string };
}

/** Guarda la modificación en firma y deja su auditoría. */
async function recordAmendment(
  tx: TenantTransaction,
  actor: HrActor,
  context: { readonly base: Base; readonly target: Target; readonly prepared: Prepared },
  input: PrepareContractAmendment,
): Promise<void> {
  const { base, target, prepared } = context;
  await tx.hrContractAmendment.create({
    data: {
      id: prepared.id,
      tenantId: actor.tenantId,
      employeeId: base.employee.id,
      contractId: base.contract.id,
      code: prepared.code,
      kind: input.change.kind,
      ...newValues(input.change),
      documentId: prepared.pdfId,
      envelopeId: prepared.envelope.id,
      envelopeCode: prepared.envelope.code,
      companySignerId: input.company_signer_id,
      signBy: fromCalendarDate(prepared.signBy),
      message: input.message,
      sentBy: actor.userId,
      requestKey: target.key,
    },
  });
  await auditHr(tx, actor, {
    action: 'hr.contract.amendment_prepare',
    entityType: 'hr_contract_amendment',
    entityId: prepared.id,
    changes: {
      employee_id: base.employee.id,
      kind: input.change.kind,
      code: prepared.code,
      status: 'in_signature',
    },
  });
}

/** Prepara la modificación y la envía a firma, con su auditoría. */
export async function prepareAmendment(
  tx: TenantTransaction,
  principal: Principal,
  actor: HrActor,
  target: Target,
  input: PrepareContractAmendment,
): Promise<ContractAmendmentCreated> {
  await lockKey(tx, `hr.amendment:${actor.tenantId}:${target.employeeId}`);
  const replay = await replayed(tx, actor, target);
  if (replay !== null) return replay;
  const base = await amendableBase(tx, actor, target.employeeId);
  await assertChange(tx, base, input.change);
  const pdf = await attachablePdfForSignature(tx, principal, input.file_id);
  if (pdf === null) {
    throw hrInvalid(
      'Adjunte la modificación en PDF, cargada por usted y revisada por el antivirus.',
    );
  }
  const id = uuidv7();
  const code = await nextBusinessCode(tx, AMENDMENT_SEQUENCE, actor.at, AMENDMENTS);
  const signBy = addDays(base.today, HIRING_SIGNATURE_DAYS);
  const envelope = await sendToSign(tx, actor, base, { id, code, signBy }, { ...input, pdf });
  const prepared = { id, code, signBy, pdfId: pdf.id, envelope };
  await recordAmendment(tx, actor, { base, target, prepared }, input);
  return { id, code };
}
