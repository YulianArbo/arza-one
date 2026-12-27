import {
  CONTRACT_FORMATS,
  contractTermsSchema,
  contractTypeSchema,
  type ContractPreparation,
  type ContractTerms,
  type DocumentDraftStatus,
} from '@arza/contracts';

import type { HrContract, HrEmployee } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { toCalendarDate } from '../../core/index.js';
import { isPrivateFormReady, systemFormPdf } from '../../doc/index.js';
import { minorProblem } from '../domain/minor-apprentice.js';
import { personTexts } from './contract-format-data.js';
import { readPersonal } from './employee-record-store.js';
import { hrConflict } from './hr-support.js';

// Condiciones del contrato laboral que se está preparando (B52, etapa 4). Van cifradas y atadas a
// su contrato: llevan datos del representante legal de un aprendiz menor de edad.

type Owner = Pick<HrContract, 'id' | 'tenantId'>;

function context({ tenantId, id }: Owner): string {
  return `hr.contract.terms:${tenantId}:${id}`;
}

export function encryptTerms(cipher: FieldCipher, owner: Owner, terms: ContractTerms): string {
  return cipher.encrypt(JSON.stringify(terms), context(owner));
}

export function readTerms(
  cipher: FieldCipher,
  contract: Owner & Pick<HrContract, 'terms'>,
): ContractTerms | null {
  if (contract.terms === null) return null;
  return contractTermsSchema.parse(JSON.parse(cipher.decrypt(contract.terms, context(contract))));
}

/** El formato oficial que corresponde al tipo de contrato. */
export function formatOf(contract: Pick<HrContract, 'type'>): string {
  return CONTRACT_FORMATS[contractTypeSchema.parse(contract.type)];
}

/** Cómo va el PDF generado de un contrato o de un otrosí. */
export async function draftStatus(
  tx: TenantTransaction,
  formRecordId: string | null,
): Promise<DocumentDraftStatus> {
  if (formRecordId === null) return 'none';
  return (await systemFormPdf(tx, formRecordId))?.status ?? 'none';
}

/** Ningún menor de edad se vincula sin la autorización del Inspector de Trabajo. */
export function assertMinorAuthorized(
  cipher: FieldCipher,
  employee: HrEmployee,
  contract: HrContract,
): void {
  const birthDate = readPersonal(cipher, employee).birth_date;
  if (birthDate === undefined) {
    if (contract.type !== 'apprenticeship') return;
    throw hrConflict('Registre la fecha de nacimiento del aprendiz en Datos personales.');
  }
  const terms = readTerms(cipher, contract);
  const problem = minorProblem(terms, birthDate, toCalendarDate(employee.hireDate));
  if (problem !== null) throw hrConflict(problem);
}

/** Lo que falta en la ficha para llenar el formato de ese contrato. */
export async function missingForFormat(
  tx: TenantTransaction,
  cipher: FieldCipher,
  employee: HrEmployee,
  contract: Pick<HrContract, 'type'>,
): Promise<string[]> {
  const { missing } = await personTexts(tx, cipher, employee);
  const noBirth = readPersonal(cipher, employee).birth_date === undefined;
  return contract.type === 'apprenticeship' && noBirth
    ? [...missing, 'Fecha de nacimiento (Datos personales)']
    : [...missing];
}

/** Lo que muestra la pestaña Contrato mientras se prepara; null en los demás estados. */
export async function preparationView(
  tx: TenantTransaction,
  cipher: FieldCipher,
  employee: HrEmployee,
  contract: HrContract | null,
): Promise<ContractPreparation | null> {
  if (contract?.status !== 'preparing') return null;
  const format = formatOf(contract);
  return {
    format_code: format,
    format_ready: await isPrivateFormReady(tx, format),
    terms: readTerms(cipher, contract),
    missing: await missingForFormat(tx, cipher, employee, contract),
    document: await draftStatus(tx, contract.formRecordId),
  };
}
