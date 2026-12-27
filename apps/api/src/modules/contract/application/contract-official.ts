import {
  contractFormFields,
  contractRenewalSchema,
  particularsProblems,
  type ContractClauseRequest,
  type ContractParticulars,
} from '@arza/contracts';
import { z } from 'zod';

import type { CtrContract } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday } from '../../core/index.js';
import {
  isOfficialWordPublished,
  officialWordDocument,
  type FileStorage,
  type PdfRenderDependencies,
} from '../../doc/index.js';
import {
  officialClausePrefix,
  officialContext,
  type StoredTexts,
} from '../domain/official-texts.js';
import { contractHtml, type ContractHtml } from './contract-document.js';
import { officialNotPublished, particularsInvalid } from './contract-messages.js';
import { companySigner } from './signature-company-signers.js';

// Contratos con el formato oficial (B52, etapa 4). La plantilla cargada con las cláusulas aprobadas
// exige su ficha y quién representa a la empresa; el PDF sale del Word que Calidad publicó, con el
// mismo diseño del documento aprobado. Los contratos anteriores conservan su maqueta.

/** Clave con que el contrato guarda a la persona de la Dirección que lo firma por la empresa. */
const SIGNER = 'firmante_empresa';

const storedSchema = z.record(z.string(), z.string());

export function isOfficialTemplate(code: string, clauseKeys: readonly string[]): boolean {
  return clauseKeys.some((key) => key.startsWith(officialClausePrefix(code)));
}

export async function usesOfficialForm(
  tx: TenantTransaction,
  template: { readonly id: string; readonly code: string },
): Promise<boolean> {
  const clauses = await tx.ctrTemplateClause.findMany({
    where: { templateId: template.id, deletedAt: null },
    select: { clauseKey: true },
  });
  return isOfficialTemplate(
    template.code,
    clauses.map(({ clauseKey }) => clauseKey),
  );
}

interface OfficialInput {
  readonly company_signer_id: string | null;
  readonly particulars: ContractParticulars;
}

/** Valida la ficha y entrega sus valores; solo los datos que pide el formato. */
export async function officialValues(
  tx: TenantTransaction,
  code: string,
  input: OfficialInput,
  at: Date,
): Promise<StoredTexts> {
  if (!(await isOfficialWordPublished(tx, code))) throw officialNotPublished(code);
  const [field] = contractFormFields(code).filter(
    ({ key }) => particularsProblems(code, input.particulars)[key] !== undefined,
  );
  if (field !== undefined) throw particularsInvalid(field.label);
  if (input.company_signer_id === null) throw particularsInvalid('Quién firma por la empresa');
  const signer = await companySigner(tx, input.company_signer_id, at);
  return {
    ...Object.fromEntries(
      contractFormFields(code).map(({ key }) => [key, input.particulars[key] ?? '']),
    ),
    [SIGNER]: signer.userId,
    empresa_representante: signer.name,
    empresa_representante_documento: signer.document,
    empresa_correo: signer.email,
  };
}

/** Las cláusulas oficiales van en el orden del formato y las agregadas, al final. */
export function inOfficialOrder(
  code: string,
  requested: readonly ContractClauseRequest[],
): ContractClauseRequest[] {
  const prefix = officialClausePrefix(code);
  const isOfficial = (clause: ContractClauseRequest) =>
    clause.clause_key?.startsWith(prefix) === true;
  return [
    ...requested
      .filter(isOfficial)
      .sort((a, b) => (a.clause_key ?? '').localeCompare(b.clause_key ?? '')),
    ...requested.filter((clause) => !isOfficial(clause)),
  ];
}

/** Quién firma por la empresa según el contrato oficial; null si el contrato no lo usa. */
export function officialSignerId(contract: Pick<CtrContract, 'variableValues'>): string | null {
  return storedSchema.parse(contract.variableValues)[SIGNER] ?? null;
}

/** La ficha guardada con el contrato, para mostrarla y volver a editarla. */
export function storedParticulars(
  contract: Pick<CtrContract, 'variableValues'>,
  code: string,
): ContractParticulars {
  if (officialSignerId(contract) === null) return {};
  const values = storedSchema.parse(contract.variableValues);
  return Object.fromEntries(contractFormFields(code).map(({ key }) => [key, values[key] ?? '']));
}

/** El Word oficial lleno con el contrato aprobado; null si Calidad ya no lo tiene publicado. */
async function officialContractWord(
  tx: TenantTransaction,
  storage: Pick<FileStorage, 'read'>,
  contract: CtrContract,
) {
  const [template, clauses] = await Promise.all([
    tx.ctrTemplate.findFirstOrThrow({ where: { id: contract.templateId } }),
    tx.ctrContractClause.findMany({
      where: { contractId: contract.id, deletedAt: null },
      orderBy: { position: 'asc' },
    }),
  ]);
  const context = officialContext({
    templateCode: template.code,
    title: contract.title,
    renewal: contractRenewalSchema.parse(contract.renewal),
    signedOn: bogotaToday(contract.decidedAt ?? contract.updatedAt),
    values: storedSchema.parse(contract.variableValues),
    clauses,
  });
  const target = { code: template.code, fileName: contract.code };
  return officialWordDocument(tx, storage, target, context);
}

interface ConvertDependencies {
  readonly storage: Pick<FileStorage, 'read'>;
  readonly convertHtml: (document: ContractHtml) => Promise<Buffer>;
  readonly convertOffice: PdfRenderDependencies['convertOffice'];
}

/**
 * De dónde sale el PDF: del Word oficial o de la maqueta de siempre. Null si Calidad retiró el Word
 * después de aprobar el contrato: queda pendiente hasta que publique uno, sin frenar a los demás.
 */
export async function contractSource(
  deps: ConvertDependencies,
  tx: TenantTransaction,
  contract: CtrContract,
): Promise<(() => Promise<Buffer>) | null> {
  if (officialSignerId(contract) === null) {
    const html = await contractHtml(tx, contract);
    return () => deps.convertHtml(html);
  }
  const word = await officialContractWord(tx, deps.storage, contract);
  return word === null ? null : () => deps.convertOffice(word);
}
