import {
  AMENDMENT_FORMATS,
  amendmentFormatOf,
  CONTRACT_TYPES,
  contractTypeSchema,
  SOCIAL_SECURITY,
  WORK_MODES,
  workModeSchema,
  type AmendmentDocumentTerms,
  type ContractAmendmentChange,
  type PrepareContractAmendment,
} from '@arza/contracts';
import { pesos, printedDate } from '@arza/templates';

import type { HrContract, HrEmployee } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { catalogLabels, positionsById, toCalendarDate } from '../../core/index.js';
import { recordSystemForm } from '../../doc/index.js';
import { amendmentTexts, type Texts } from '../domain/contract-texts.js';
import { companyTexts, identityTexts } from './contract-format-data.js';
import { readSection } from './employee-record-store.js';
import { hrConflict, hrInvalid, type HrActor } from './hr-support.js';

// Otrosíes con el formato oficial (B52, etapa 4): AN-GTH-001 para el teletrabajo y AN-GTH-002 para
// el cargo y el salario. La prórroga y las demás modalidades no tienen formato: llevan su PDF.

interface AmendmentBase {
  readonly employee: HrEmployee;
  readonly contract: HrContract;
  readonly today: string;
}

interface AmendmentSource {
  readonly base: AmendmentBase;
  readonly change: ContractAmendmentChange;
  readonly terms: AmendmentDocumentTerms;
}

/** Las condiciones del formato que corresponde al cambio, o el aviso de adjuntar un PDF. */
export function formatTerms(input: PrepareContractAmendment): AmendmentDocumentTerms {
  const format = amendmentFormatOf(input.change);
  if (format === null) {
    throw hrInvalid('Este cambio no tiene formato oficial: adjunte el documento en PDF.');
  }
  if (input.terms?.kind !== format) {
    throw hrInvalid('Escriba las condiciones del otrosí o adjunte el documento en PDF.');
  }
  return input.terms;
}

function contractDay(contract: HrContract): string {
  return printedDate(toCalendarDate(contract.signedOn ?? contract.startsOn));
}

async function riskInsurer(
  tx: TenantTransaction,
  cipher: FieldCipher,
  employee: HrEmployee,
): Promise<string> {
  const { data } = await readSection(tx, cipher, employee, 'social_security');
  const entity = data?.risk.entity ?? null;
  if (entity === null) {
    throw hrConflict('Registre la ARL del colaborador en la pestaña Seguridad social.');
  }
  return (await catalogLabels(tx, SOCIAL_SECURITY.risk.catalog)).get(entity) ?? entity;
}

async function positionTexts(
  tx: TenantTransaction,
  { employee, contract }: AmendmentBase,
  change: Extract<ContractAmendmentChange, { kind: 'position_salary' }>,
): Promise<Texts> {
  const names = await positionsById(tx, [employee.positionId, change.position_id]);
  const type = CONTRACT_TYPES[contractTypeSchema.parse(contract.type)];
  const code = contract.recordCode ?? contract.envelopeCode;
  return {
    contrato: code === null ? `Contrato a ${type.toLowerCase()}` : `${code}, ${type.toLowerCase()}`,
    cargo_anterior: names.get(employee.positionId)?.name ?? '',
    cargo_nuevo: names.get(change.position_id)?.name ?? '',
    salario_anterior: pesos(contract.salary.toFixed(2)),
    salario_nuevo: pesos(change.salary),
    modalidad: WORK_MODES[workModeSchema.parse(employee.workMode)],
  };
}

/** Llena el Word oficial del otrosí; el PDF queda listo para revisar en unos segundos. */
export async function recordAmendmentFormat(
  tx: TenantTransaction,
  actor: HrActor,
  cipher: FieldCipher,
  target: { readonly id: string; readonly companySignerId: string },
  { base, change, terms }: AmendmentSource,
): Promise<string> {
  const { employee, contract } = base;
  const person = await identityTexts(tx, employee);
  if (person.nombre === null || person.documento === null) {
    throw hrConflict('Registre el documento de identidad del colaborador.');
  }
  const specific =
    change.kind === 'position_salary'
      ? await positionTexts(tx, base, change)
      : { arl: await riskInsurer(tx, cipher, employee) };
  const format = AMENDMENT_FORMATS[terms.kind];
  const record = await recordSystemForm(tx, actor, {
    templateCode: format,
    entityType: 'hr_contract_amendment',
    entityId: target.id,
    data: {
      ...(await companyTexts(tx, target.companySignerId, actor.at)),
      nombre: person.nombre,
      documento: person.documento,
      fecha_contrato: contractDay(contract),
      fecha_efecto: change.kind === 'extension' ? '' : printedDate(change.effective_on),
      ...amendmentTexts(terms),
      ...specific,
    },
  });
  if (record === null) {
    throw hrConflict(`Calidad debe publicar ${format} con su Word oficial antes de generarlo.`);
  }
  return record.id;
}
