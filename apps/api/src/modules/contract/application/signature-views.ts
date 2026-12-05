import {
  signatureEventTypeSchema,
  signatureMethodSchema,
  signatureSourceSchema,
  signerKindSchema,
  type ChainProtectionView,
  type Envelope,
} from '@arza/contracts';

import type { SigChainSeal, SigEvent, SigKeyCheckpoint } from '../../../generated/prisma/client.js';
import { signatureKeys } from '../../../platform/crypto/signature-keys.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { chainIntact, chainProtection, type KeyedLink } from '../domain/signature-chain.js';
import { envelopeStatusOf, signerStatusOf, type EnvelopeWithSigners } from './signature-records.js';

// El proceso de firma como lo ve el equipo en la ficha del contrato (B25): sus firmantes, su
// cadena de eventos y si la cadena sigue intacta. La IP y el navegador de cada evento son evidencia:
// solo los ve quien tiene el permiso de ver las evidencias.

const detailsValue = (value: unknown): string | number | boolean | null =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? value
    : null;

/** Los eventos guardados como eslabones de la cadena, con su sello si lo tienen. */
export function linksOf(events: readonly SigEvent[]): KeyedLink[] {
  return events.map((event) => ({
    envelopeId: event.envelopeId,
    signerId: event.signerId,
    sequence: event.sequence,
    type: event.type,
    ip: event.ip,
    userAgent: event.userAgent,
    occurredAt: event.occurredAt,
    details: Object.fromEntries(
      Object.entries((event.details ?? {}) as Record<string, unknown>).map(([key, value]) => [
        key,
        detailsValue(value),
      ]),
    ),
    prevHash: event.prevHash,
    hash: event.hash,
    mac: event.mac,
    macKeyId: event.macKeyId,
  }));
}

export async function envelopeEvents(
  tx: TenantTransaction,
  envelopeId: string,
): Promise<SigEvent[]> {
  return tx.sigEvent.findMany({ where: { envelopeId }, orderBy: { sequence: 'asc' } });
}

/** Sellos de la cadena hechos con el comando para las cadenas anteriores al B50. */
export async function envelopeSeals(
  tx: TenantTransaction,
  envelopeId: string,
): Promise<SigChainSeal[]> {
  return tx.sigChainSeal.findMany({ where: { envelopeId }, orderBy: { sealedAt: 'asc' } });
}

/** Constancias de la empresa de que ya selló sus cadenas anteriores al B50. */
export async function keyCheckpoints(tx: TenantTransaction): Promise<SigKeyCheckpoint[]> {
  return tx.sigKeyCheckpoint.findMany({ orderBy: { checkedAt: 'asc' } });
}

/** Lo que se necesita para saber qué tan protegida está la cadena de un proceso. */
export interface EnvelopeChain {
  readonly events: readonly SigEvent[];
  readonly seals: readonly SigChainSeal[];
  readonly checkpoints: readonly SigKeyCheckpoint[];
}

/** La cadena del proceso, desde la huella del documento, está completa y sin cambios. */
function envelopeChainIntact(
  envelope: Pick<EnvelopeWithSigners, 'documentSha256' | 'lastEventHash' | 'eventCount'>,
  events: readonly SigEvent[],
): boolean {
  const last = events.at(-1);
  return (
    events.length === envelope.eventCount &&
    (last?.hash ?? envelope.documentSha256) === envelope.lastEventHash &&
    chainIntact(envelope.documentSha256, linksOf(events))
  );
}

/** Protección de la cadena con la llave (B50): con la llave actual o una anterior configurada. */
function protectionView(
  envelope: Pick<EnvelopeWithSigners, 'id' | 'documentSha256' | 'headMac' | 'headMacKeyId'>,
  chain: EnvelopeChain,
  intact: boolean,
): ChainProtectionView {
  const keys = signatureKeys();
  const protection = chainProtection(
    {
      envelopeId: envelope.id,
      genesis: envelope.documentSha256,
      links: linksOf(chain.events),
      seals: chain.seals,
      head: { mac: envelope.headMac, keyId: envelope.headMacKeyId },
      checkpoints: chain.checkpoints,
      intact,
    },
    (message, seal) => keys.chainMacValid(message, seal),
  );
  return {
    status: protection.status,
    since: protection.status === 'protected_since' ? protection.since.toISOString() : null,
  };
}

interface Viewer {
  readonly userId: string;
  readonly seesEvidence: boolean;
}

function signerView(signer: EnvelopeWithSigners['signers'][number], viewer: Viewer) {
  return {
    id: signer.id,
    kind: signerKindSchema.parse(signer.kind),
    sign_order: signer.signOrder,
    name: signer.name,
    email: signer.email,
    id_number: signer.idNumber,
    role: signer.role,
    status: signerStatusOf(signer),
    method: signer.method === null ? null : signatureMethodSchema.parse(signer.method),
    opened_at: signer.openedAt?.toISOString() ?? null,
    signed_at: signer.signedAt?.toISOString() ?? null,
    rejected_at: signer.rejectedAt?.toISOString() ?? null,
    reject_reason: signer.rejectReason,
    reminders: signer.reminders,
    code_locked: signer.codeLocked,
    is_me: signer.kind === 'company' && signer.userId === viewer.userId,
  };
}

function eventView(event: SigEvent, names: ReadonlyMap<string, string>, viewer: Viewer) {
  return {
    id: event.id,
    type: signatureEventTypeSchema.parse(event.type),
    signer_name: event.signerId === null ? null : (names.get(event.signerId) ?? null),
    occurred_at: event.occurredAt.toISOString(),
    ip: viewer.seesEvidence ? event.ip : null,
    user_agent: viewer.seesEvidence ? event.userAgent : null,
    hash: event.hash,
  };
}

export function envelopeView(
  envelope: EnvelopeWithSigners,
  chain: EnvelopeChain,
  viewer: Viewer,
): Envelope {
  const { events } = chain;
  const intact = envelopeChainIntact(envelope, events);
  const names = new Map(envelope.signers.map((signer) => [signer.id, signer.name]));
  return {
    id: envelope.id,
    code: envelope.code,
    source: signatureSourceSchema.parse(envelope.source),
    document: {
      id: envelope.amendmentId ?? envelope.contractId ?? envelope.sourceId ?? envelope.id,
      code: envelope.documentCode,
      title: envelope.documentTitle,
      sha256: envelope.documentSha256,
    },
    status: envelopeStatusOf(envelope),
    message: envelope.message,
    expires_at: envelope.expiresAt.toISOString(),
    sent_at: envelope.sentAt?.toISOString() ?? null,
    completed_at: envelope.completedAt?.toISOString() ?? null,
    closed_reason: envelope.closedReason,
    signed:
      envelope.verificationCode === null
        ? null
        : {
            status: envelope.sealStatus === 'ready' ? 'ready' : 'pending',
            sha256: envelope.signedSha256,
            verification_code: envelope.verificationCode,
          },
    signers: envelope.signers.map((signer) => signerView(signer, viewer)),
    events: events.map((event) => eventView(event, names, viewer)),
    chain_intact: intact,
    chain_protection: viewer.seesEvidence ? protectionView(envelope, chain, intact) : null,
    created_at: envelope.createdAt.toISOString(),
    version: envelope.version,
  };
}
