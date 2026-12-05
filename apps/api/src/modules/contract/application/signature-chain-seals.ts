import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { Clock } from '../../../platform/clock/clock.js';
import { signatureKeys } from '../../../platform/crypto/signature-keys.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  chainIntact,
  chainProtection,
  chainSealMessage,
  keyCheckpointMessage,
} from '../domain/signature-chain.js';
import { systemActor } from './contract-support.js';
import {
  auditSignature,
  chainHeadSeal,
  findEnvelope,
  type EnvelopeWithSigners,
} from './signature-records.js';
import { envelopeEvents, envelopeSeals, linksOf } from './signature-views.js';

// `pnpm firmas:sellar-cadenas` (B50, decisión 5): sella con la llave actual las cadenas anteriores
// al bloque (las que tienen eventos sin sello), sin reescribirlas, y deja en cada empresa la
// constancia de que ya las selló. El sello protege desde su fecha; no prueba nada anterior. Se corre
// después del despliegue y después de cada rotación de la llave. Repetirlo no duplica nada: hay un
// sello por cadena y por llave, y una constancia por empresa y por llave. Una cadena que ya no está
// íntegra no se sella, para no dar por buena una alteración; se informa.

interface ChainSealResult {
  /** Cadenas selladas en esta corrida. */
  readonly sealed: number;
  /** Cadenas que ya tenían el sello de esta llave. */
  readonly alreadySealed: number;
  /** Cadenas que no se sellaron porque no están íntegras. */
  readonly notIntact: number;
}

type Outcome = keyof ChainSealResult;

async function tenantsToSeal(database: DatabaseService, keyId: string): Promise<string[]> {
  const rows = await database.withoutTenant(
    (tx) =>
      tx.$queryRaw<{ id: string }[]>`
        SELECT sig_tenants_to_seal AS id FROM sig_tenants_to_seal(${keyId})`,
  );
  return rows.map((row) => row.id);
}

async function envelopesToSeal(tx: TenantTransaction, keyId: string): Promise<string[]> {
  const rows = await tx.sigEnvelope.findMany({
    where: {
      deletedAt: null,
      events: { some: { mac: null } },
      chainSeals: { none: { keyId } },
    },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((row) => row.id);
}

/**
 * La cadena está íntegra y lo que ya tiene sellado coincide con la llave: sus eventos sellados, sus
 * sellos de antes (de esta llave o de una anterior) y el sello de su final.
 */
async function sealable(
  tx: TenantTransaction,
  envelopeId: string,
): Promise<EnvelopeWithSigners | null> {
  const envelope = await findEnvelope(tx, envelopeId);
  const links = linksOf(await envelopeEvents(tx, envelopeId));
  const last = links.at(-1);
  if (last === undefined) return null;
  const genesis = envelope.documentSha256;
  const intact =
    links.length === envelope.eventCount &&
    last.hash === envelope.lastEventHash &&
    chainIntact(genesis, links);
  const keys = signatureKeys();
  const protection = chainProtection(
    {
      envelopeId,
      genesis,
      links,
      seals: await envelopeSeals(tx, envelopeId),
      head: { mac: envelope.headMac, keyId: envelope.headMacKeyId },
      // La parte sin sello es justo la que se va a sellar.
      checkpoints: [],
      intact,
    },
    (message, seal) => keys.chainMacValid(message, seal),
  );
  return intact && protection.status !== 'mismatch' ? envelope : null;
}

/** Sella una cadena; bloquea el proceso para que no le entre un evento mientras tanto. */
async function sealEnvelope(tx: TenantTransaction, envelopeId: string, at: Date): Promise<Outcome> {
  await tx.$queryRaw`SELECT id FROM sig_envelopes WHERE id = ${envelopeId}::uuid FOR UPDATE`;
  const keys = signatureKeys();
  const existing = await tx.sigChainSeal.findFirst({ where: { envelopeId, keyId: keys.keyId } });
  if (existing !== null) return 'alreadySealed';
  const envelope = await sealable(tx, envelopeId);
  if (envelope === null) return 'notIntact';
  const head = {
    envelopeId,
    eventCount: envelope.eventCount,
    lastEventHash: envelope.lastEventHash,
  };
  const { mac, keyId } = keys.chainMac(chainSealMessage({ ...head, sealedAt: at }));
  await tx.sigChainSeal.create({
    data: { ...head, sealedAt: at, tenantId: envelope.tenantId, keyId, mac },
  });
  await tx.sigEnvelope.update({ where: { id: envelopeId }, data: chainHeadSeal(head) });
  await auditSignature(tx, systemActor(envelope.tenantId, at), 'signature.chain.seal', envelope, {
    event_count: head.eventCount,
    key_id: keyId,
  });
  return 'sealed';
}

/** Deja la constancia, con la llave actual, de que la empresa ya selló sus cadenas anteriores. */
async function checkpointTenant(tx: TenantTransaction, tenantId: string, at: Date): Promise<void> {
  const keys = signatureKeys();
  const existing = await tx.sigKeyCheckpoint.findFirst({ where: { keyId: keys.keyId } });
  if (existing !== null) return;
  const { mac, keyId } = keys.chainMac(keyCheckpointMessage({ tenantId, checkedAt: at }));
  const checkpoint = await tx.sigKeyCheckpoint.create({
    data: { tenantId, keyId, mac, checkedAt: at },
  });
  await recordAuditEvent(tx, {
    tenantId,
    occurredAt: at,
    actor: { kind: 'system' },
    action: 'signature.key.checkpoint',
    entityType: 'sig_key_checkpoint',
    entityId: checkpoint.id,
    result: 'success',
    changes: { key_id: keyId },
    meta: null,
  });
}

export async function sealSignatureChains(
  database: DatabaseService,
  clock: Clock,
): Promise<ChainSealResult> {
  const keyId = signatureKeys().keyId;
  const result: Record<Outcome, number> = { sealed: 0, alreadySealed: 0, notIntact: 0 };
  for (const tenantId of await tenantsToSeal(database, keyId)) {
    const scope = { tenantId, userId: null };
    const ids = await database.withTenant(scope, async (tx) => envelopesToSeal(tx, keyId));
    for (const id of ids) {
      const outcome = await database.withTenant(scope, async (tx) =>
        sealEnvelope(tx, id, clock.now()),
      );
      result[outcome] += 1;
    }
    await database.withTenant(scope, async (tx) => checkpointTenant(tx, tenantId, clock.now()));
  }
  return result;
}
