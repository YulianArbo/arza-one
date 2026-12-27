import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, companyIdentity, nextBusinessCode } from '../../core/index.js';
import { signingPerson } from '../../party/index.js';
import { endOfBogotaDay } from '../domain/signature-rules.js';
import { companySigner, type CompanySigner } from './signature-company-signers.js';
import { assertDeadline } from './signature-preparation.js';
import { signersInvalid } from './signature-messages.js';
import {
  ENVELOPES,
  ENVELOPE_SEQUENCE,
  appendSignatureEvent,
  eventFrom,
  recordSignatureChange,
} from './signature-records.js';
import { afterSignature } from './signature-progress.js';
import { EMPLOYMENT_AMENDMENT_SOURCE, EMPLOYMENT_SOURCE } from './signature-sources.js';
import type { ContractActor } from './contract-support.js';

/** La prórroga u otrosí que se firma en lugar del contrato inicial (B51, E4.2). */
export interface EmploymentAmendmentDocument {
  readonly id: string;
  /** Código de negocio que ve quien firma (OTR-…), nunca el identificador interno. */
  readonly code: string;
  readonly title: string;
}

interface EmploymentGuardian {
  readonly name: string;
  readonly document: string;
  readonly email: string;
}

/** Datos que Talento Humano ya validó para enviar el contrato laboral a firma. */
export interface EmploymentSignatureRequest {
  readonly contractId: string;
  /** Solo para una prórroga u otrosí; sin él se firma el contrato inicial. */
  readonly amendment?: EmploymentAmendmentDocument;
  readonly personId: string;
  readonly email: string;
  /** Representante legal de un aprendiz menor de edad: firma después de él (B52, etapa 4). */
  readonly guardian?: EmploymentGuardian;
  readonly companySignerId: string;
  readonly pdf: { readonly id: string; readonly sha256: string };
  readonly expiresOn: string;
  readonly message: string | null;
}

interface EmploymentPerson {
  readonly name: string;
  readonly document: string;
}

interface SignerScope {
  readonly tenantId: string;
  readonly envelopeId: string;
}

const MISSING_DOCUMENT =
  'Registre el documento de identidad de la persona antes de enviar a firma.';

/** Persona que firma como colaboradora: debe tener documento registrado en Terceros. */
async function employmentPerson(
  tx: TenantTransaction,
  personId: string,
): Promise<EmploymentPerson> {
  const person = await signingPerson(tx, personId);
  if (person === null) throw signersInvalid(MISSING_DOCUMENT);
  if (person.document === null) throw signersInvalid(MISSING_DOCUMENT);
  return { name: person.name, document: person.document };
}

function sourceOf(input: EmploymentSignatureRequest): { source: string; sourceId: string } {
  return input.amendment === undefined
    ? { source: EMPLOYMENT_SOURCE, sourceId: input.contractId }
    : { source: EMPLOYMENT_AMENDMENT_SOURCE, sourceId: input.amendment.id };
}

/**
 * Proceso creado ya enviado: la persona firma primero, luego su representante si es menor, y la empresa de última. El correo muestra
 * un código de negocio (decisión 32): el de la modificación o, en el contrato inicial, el del
 * propio proceso de firma.
 */
async function createEmploymentEnvelope(
  tx: TenantTransaction,
  actor: ContractActor,
  input: EmploymentSignatureRequest,
) {
  const code = await nextBusinessCode(tx, ENVELOPE_SEQUENCE, actor.at, ENVELOPES);
  const { source, sourceId } = sourceOf(input);
  return tx.sigEnvelope.create({
    data: {
      tenantId: actor.tenantId,
      code,
      source,
      sourceId,
      partyId: input.personId,
      documentFileId: input.pdf.id,
      documentSha256: input.pdf.sha256,
      documentCode: input.amendment?.code ?? code,
      documentTitle: input.amendment?.title ?? 'Contrato laboral',
      message: input.message,
      expiresAt: endOfBogotaDay(input.expiresOn),
      lastEventHash: input.pdf.sha256,
      status: 'sent',
      sentAt: actor.at,
      sentBy: actor.userId,
      sendKey: `${source}:${sourceId}`,
    },
  });
}

function clientRow(
  scope: SignerScope,
  input: EmploymentSignatureRequest,
  person: EmploymentPerson,
) {
  return {
    ...scope,
    kind: 'client',
    partyId: input.personId,
    name: person.name,
    email: input.email,
    idNumber: person.document,
    role: 'Colaborador',
    signOrder: 1,
  };
}

function guardianRow(scope: SignerScope, personId: string, guardian: EmploymentGuardian) {
  return {
    ...scope,
    kind: 'client',
    partyId: personId,
    name: guardian.name,
    email: guardian.email,
    idNumber: guardian.document,
    role: 'Representante legal del aprendiz',
    signOrder: 2,
  };
}

function companyRow(
  scope: SignerScope,
  company: CompanySigner,
  legalName: string,
  signOrder: number,
) {
  return {
    ...scope,
    kind: 'company',
    userId: company.userId,
    partyId: company.personId,
    name: company.name,
    email: company.email,
    idNumber: company.document,
    role: `Por ${legalName}`,
    signOrder,
  };
}

async function createEmploymentSigners(
  tx: TenantTransaction,
  scope: SignerScope,
  input: EmploymentSignatureRequest,
  person: EmploymentPerson,
  company: CompanySigner,
  legalName: string,
): Promise<void> {
  const people = [
    clientRow(scope, input, person),
    ...(input.guardian === undefined ? [] : [guardianRow(scope, input.personId, input.guardian)]),
  ];
  await tx.sigSigner.createMany({
    data: [...people, companyRow(scope, company, legalName, people.length + 1)],
  });
}

async function announceEmploymentSignature(
  tx: TenantTransaction,
  actor: ContractActor,
  envelope: Awaited<ReturnType<typeof createEmploymentEnvelope>>,
  input: EmploymentSignatureRequest,
): Promise<void> {
  await appendSignatureEvent(tx, envelope.id, actor.at, eventFrom(actor, 'created', null));
  await appendSignatureEvent(tx, envelope.id, actor.at, eventFrom(actor, 'sent', null));
  await recordSignatureChange(tx, actor, {
    action: 'signature.envelope.send',
    event: 'signature.envelope.sent',
    envelope,
    changes: {
      status: [null, 'sent'],
      signers: input.guardian === undefined ? 2 : 3,
      expires_on: input.expiresOn,
    },
    payload: { source_id: sourceOf(input).sourceId, party_id: input.personId },
  });
}

/** Envía el PDF validado por Talento Humano a la persona y luego a Dirección. */
export async function sendEmploymentSignature(
  tx: TenantTransaction,
  actor: ContractActor,
  input: EmploymentSignatureRequest,
): Promise<{ id: string; code: string }> {
  assertDeadline(input.expiresOn, bogotaToday(actor.at));
  const person = await employmentPerson(tx, input.personId);
  const company = await companySigner(tx, input.companySignerId, actor.at);
  const identity = await companyIdentity(tx);
  const envelope = await createEmploymentEnvelope(tx, actor, input);
  await createEmploymentSigners(
    tx,
    { tenantId: actor.tenantId, envelopeId: envelope.id },
    input,
    person,
    company,
    identity.legalName,
  );
  await announceEmploymentSignature(tx, actor, envelope, input);
  await afterSignature(tx, actor, envelope.id);
  return { id: envelope.id, code: envelope.code };
}
