import { Inject, Injectable } from '@nestjs/common';
import {
  HIRING_SIGNATURE_DAYS,
  termsProblem,
  WORK_MODES,
  workModeSchema,
  type ContractTerms,
} from '@arza/contracts';

import type { HrContract, HrEmployee, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { sendEmploymentSignature } from '../../contract/index.js';
import {
  addDays,
  bogotaToday,
  fromCalendarDate,
  positionsById,
  toCalendarDate,
} from '../../core/index.js';
import { attachablePdfForSignature, recordSystemForm } from '../../doc/index.js';
import { candidateParties } from '../../party/index.js';
import { termsTexts } from '../domain/contract-texts.js';
import { generatedPdf } from './contract-access.js';
import { companyTexts, personTexts } from './contract-format-data.js';
import {
  assertMinorAuthorized,
  encryptTerms,
  formatOf,
  missingForFormat,
  readTerms,
} from './contract-terms-store.js';
import { readPersonal } from './employee-record-store.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, lockKey, type HrActor } from './hr-support.js';

// Contrato laboral con el formato oficial (B52, etapa 4): Talento Humano escribe las condiciones,
// la plataforma llena el Word y arma el PDF, Talento Humano lo revisa y lo envía a firma. Nada sale
// a firma sin esa revisión.

export interface ContractTarget {
  readonly employeeId: string;
  /** Versión del contrato que vio quien actúa. */
  readonly version: number;
}

interface Preparing {
  readonly employee: HrEmployee;
  readonly contract: HrContract;
}

/** Quien firma también por el aprendiz menor de edad. */
function guardianOf(terms: ContractTerms | null) {
  const minor = terms?.type === 'apprenticeship' ? terms.minor : null;
  if (minor === null) return null;
  const { guardian_name: name, guardian_document: document, guardian_email: email } = minor;
  return { name, document, email };
}

/** El contrato en preparación, bloqueado mientras dura el cambio. */
async function preparingContract(
  tx: TenantTransaction,
  actor: HrActor,
  { employeeId, version }: ContractTarget,
): Promise<Preparing> {
  await lockKey(tx, `hr.activate:${actor.tenantId}:${employeeId}`);
  const employee = await tx.hrEmployee.findFirst({ where: { id: employeeId, deletedAt: null } });
  if (employee === null) throw hrNotFound('El colaborador no existe.');
  const contract = await tx.hrContract.findFirst({
    where: { employeeId, status: 'preparing', deletedAt: null },
  });
  if (contract === null) throw hrConflict('El contrato ya no está en preparación.');
  if (contract.version !== version) throw versionConflict();
  return { employee, contract };
}

async function changeContract(
  tx: TenantTransaction,
  contract: HrContract,
  data: Prisma.HrContractUncheckedUpdateManyInput,
): Promise<void> {
  const { count } = await tx.hrContract.updateMany({
    where: { id: contract.id, version: contract.version, status: 'preparing' },
    data,
  });
  if (count !== 1) throw versionConflict();
}

function contractDates(contract: HrContract) {
  return {
    startsOn: toCalendarDate(contract.startsOn),
    endsOn: contract.endsOn === null ? null : toCalendarDate(contract.endsOn),
  };
}

/** La autorización del menor debe ser un PDF propio y revisado; si no cambió, se conserva. */
async function assertAuthorizationFile(
  tx: TenantTransaction,
  principal: Principal,
  terms: ContractTerms,
  before: ContractTerms | null,
): Promise<void> {
  const fileOf = (value: ContractTerms | null) =>
    value?.type === 'apprenticeship' ? (value.minor?.file_id ?? null) : null;
  const file = fileOf(terms);
  if (file === null || file === fileOf(before)) return;
  if ((await attachablePdfForSignature(tx, principal, file)) !== null) return;
  throw hrInvalid('Adjunte la autorización en PDF y espere la revisión del antivirus.');
}

/** Todo lo que lleva el Word: la empresa, la persona, el cargo y las condiciones. */
async function formatData(
  tx: TenantTransaction,
  cipher: FieldCipher,
  { employee, contract }: Preparing,
  terms: ContractTerms,
  at: Date,
): Promise<Prisma.InputJsonObject> {
  if (contract.companySignerId === null) throw hrConflict('Elija quién firma por la empresa.');
  const position = (await positionsById(tx, [employee.positionId])).get(employee.positionId);
  const person = await personTexts(tx, cipher, employee);
  return {
    ...(await companyTexts(tx, contract.companySignerId, at)),
    ...person.texts,
    cargo: position?.name ?? '',
    modalidad: WORK_MODES[workModeSchema.parse(employee.workMode)],
    ...termsTexts(terms, {
      ...contractDates(contract),
      salary: contract.salary.toFixed(2),
      birthDate: readPersonal(cipher, employee).birth_date ?? null,
    }),
  };
}

@Injectable()
export class ContractPreparation {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private actor(principal: Principal, meta: RequestMeta): HrActor {
    return { tenantId: principal.tenantId, userId: principal.userId, at: this.clock.now(), meta };
  }

  /** Guarda las condiciones; si ya había un PDF generado, deja de servir. */
  async saveTerms(
    principal: Principal,
    meta: RequestMeta,
    target: ContractTarget,
    terms: ContractTerms,
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const { contract } = await preparingContract(tx, actor, target);
      if (terms.type !== contract.type) {
        throw hrInvalid('Las condiciones no corresponden al tipo de contrato.');
      }
      const problem = termsProblem(terms, contractDates(contract));
      if (problem !== null) throw hrInvalid(problem.message);
      await assertAuthorizationFile(tx, principal, terms, readTerms(this.cipher, contract));
      await changeContract(tx, contract, {
        terms: encryptTerms(this.cipher, contract, terms),
        formRecordId: null,
        recordCode: null,
      });
      await auditHr(tx, actor, {
        action: 'hr.contract.terms_save',
        entityType: 'hr_contract',
        entityId: contract.id,
        // Los nombres de los campos, nunca sus valores.
        changes: { employee_id: target.employeeId, fields: Object.keys(terms) },
      });
    });
  }

  /** Llena el formato oficial; el PDF queda listo en unos segundos. */
  async generate(principal: Principal, meta: RequestMeta, target: ContractTarget): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const preparing = await preparingContract(tx, actor, target);
      const { contract, employee } = preparing;
      const terms = readTerms(this.cipher, contract);
      if (terms === null) throw hrConflict('Escriba primero las condiciones del contrato.');
      const missing = await missingForFormat(tx, this.cipher, employee, contract);
      if (missing.length > 0) {
        throw hrConflict(`Complete en la ficha del colaborador: ${missing.join('; ')}.`);
      }
      assertMinorAuthorized(this.cipher, employee, contract);
      const format = formatOf(contract);
      const record = await recordSystemForm(tx, actor, {
        templateCode: format,
        entityType: 'hr_contract',
        entityId: contract.id,
        data: await formatData(tx, this.cipher, preparing, terms, actor.at),
      });
      if (record === null) {
        throw hrConflict(`Calidad debe publicar ${format} con su Word oficial antes de generarlo.`);
      }
      await changeContract(tx, contract, { formRecordId: record.id, recordCode: record.code });
      await auditHr(tx, actor, {
        action: 'hr.contract.generate',
        entityType: 'hr_contract',
        entityId: contract.id,
        changes: { employee_id: employee.id, format, record_code: record.code },
      });
    });
  }

  /** Envía a firma el PDF que Talento Humano ya revisó. */
  async send(principal: Principal, meta: RequestMeta, target: ContractTarget): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const { contract, employee } = await preparingContract(tx, actor, target);
      const problem = 'Genere el contrato y revise su PDF antes de enviarlo a firma.';
      const pdf = await generatedPdf(tx, contract.formRecordId, problem);
      if (contract.companySignerId === null) throw hrConflict('Elija quién firma por la empresa.');
      assertMinorAuthorized(this.cipher, employee, contract);
      const guardian = guardianOf(readTerms(this.cipher, contract));
      const signBy = addDays(bogotaToday(actor.at), HIRING_SIGNATURE_DAYS);
      const envelope = await sendEmploymentSignature(tx, actor, {
        contractId: contract.id,
        personId: employee.partyId,
        email: await this.personalEmail(tx, employee),
        ...(guardian !== null && { guardian }),
        companySignerId: contract.companySignerId,
        pdf,
        expiresOn: signBy,
        message: contract.message,
      });
      await changeContract(tx, contract, {
        status: 'in_signature',
        envelopeId: envelope.id,
        envelopeCode: envelope.code,
        signBy: fromCalendarDate(signBy),
        sentBy: actor.userId,
      });
      await auditHr(tx, actor, {
        action: 'hr.contract.send',
        entityType: 'hr_contract',
        entityId: contract.id,
        changes: { employee_id: employee.id, status: ['preparing', 'in_signature'] },
      });
    });
  }

  /** El enlace de firma va al correo personal: la cuenta de trabajo todavía no existe. */
  private async personalEmail(tx: TenantTransaction, employee: HrEmployee): Promise<string> {
    const person = (await candidateParties(tx, [employee.partyId])).get(employee.partyId);
    const email = readPersonal(this.cipher, employee).personal_email ?? person?.email ?? null;
    if (email === null) throw hrInvalid('Registre el correo de la persona para enviarle la firma.');
    return email;
  }
}
