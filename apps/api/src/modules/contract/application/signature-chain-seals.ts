import type { Clock } from '../../../platform/clock/clock.js';
import { signatureKeys } from '../../../platform/crypto/signature-keys.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { chainIntact, chainProtection, chainSealMessage } from '../domain/signature-chain.js';
import { systemActor } from './contract-support.js';
import { auditSignature, findEnvelope } from './signature-records.js';
import { envelopeEvents, linksOf } from './signature-views.js';

// `pnpm firmas:sellar-cadenas` (B50, decisión 5): sella con la llave actual las cadenas anteriores
// al bloque (las que tienen eventos sin sello), sin reescribirlas. El sello protege desde su fecha;
// no prueba nada anterior. Se corre después del despliegue y después de cada rotación de la llave.
// Repetirlo no duplica sellos: hay uno por cadena y por llave. Una cadena que ya no está íntegra no
// se sella, para no dar por buena una alteración; se informa.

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
        SELECT sig_tenants_with_unsealed_chains AS id
          FROM sig_tenants_with_unsealed_chains(${keyId})`,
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

/** Sella una cadena; bloquea el proceso para que no le entre un evento mientras tanto. */
async function sealEnvelope(tx: TenantTransaction, envelopeId: string, at: Date): Promise<Outcome> {
  await tx.$queryRaw`SELECT id FROM sig_envelopes WHERE id = ${envelopeId}::uuid FOR UPDATE`;
  const keys = signatureKeys();
  const existing = await tx.sigChainSeal.findFirst({ where: { envelopeId, keyId: keys.keyId } });
  if (existing !== null) return 'alreadySealed';
  const envelope = await findEnvelope(tx, envelopeId);
  const links = linksOf(await envelopeEvents(tx, envelopeId));
  const last = links.at(-1);
  if (last === undefined) return 'notIntact';
  const genesis = envelope.documentSha256;
  const intact =
    links.length === envelope.eventCount &&
    last.hash === envelope.lastEventHash &&
    chainIntact(genesis, links);
  // Los eventos ya sellados también deben coincidir con la llave.
  const check = (message: string, seal: { mac: string; keyId: string }) =>
    keys.chainMacValid(message, seal);
  if (
    !intact ||
    chainProtection({ genesis, links, seals: [], intact }, check).status === 'mismatch'
  ) {
    return 'notIntact';
  }
  const content = {
    envelopeId,
    eventCount: links.length,
    lastEventHash: last.hash,
    sealedAt: at,
  };
  const { mac, keyId } = keys.chainMac(chainSealMessage(content));
  await tx.sigChainSeal.create({
    data: { ...content, tenantId: envelope.tenantId, keyId, mac },
  });
  await auditSignature(tx, systemActor(envelope.tenantId, at), 'signature.chain.seal', envelope, {
    event_count: content.eventCount,
    key_id: keyId,
  });
  return 'sealed';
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
  }
  return result;
}
