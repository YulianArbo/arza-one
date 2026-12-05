import { createHash } from 'node:crypto';

import type pg from 'pg';

import type { ChainProtectionView } from '@arza/contracts';

import {
  chainSealMessage,
  keyCheckpointMessage,
} from '../../../../src/modules/contract/domain/signature-chain.js';
import { runTenantExportWork, runTenantPurgeWork } from '../../../../src/modules/tenancy/index.js';
import { signatureKeys } from '../../../../src/platform/crypto/signature-keys.js';
import { testEnv } from '../../../support/test-env.js';
import type { Person } from '../../iam/support/access-scenario.js';
import { tenantScope } from '../../iam/support/iam-fixtures.js';
import { connect, integrationDatabase } from '../../support/integration-database.js';
import { later, requestExport, workDeps } from '../../tenancy/support/export-steps.js';
import { card, operator, sendAs } from '../../tenancy/support/tenancy-fixture.js';
import type { Prepared, SignatureScenario } from './signature-scenario.js';

// Pasos compartidos de las pruebas de la llave de la firma (B50, ADR-030). Llaves ficticias.

/** La misma llave ficticia con que arranca la aplicación de prueba (test-env.ts). */
export const TEST_KEY = testEnv()['SIGNATURE_HMAC_KEY'] ?? '';
export const NEW_KEY = 'ficticia-nueva-ficticia-nueva-ficticia-nueva';

export function plainSha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function clientEmail(prepared: Prepared): string {
  return prepared.client.signers[0]?.email ?? '';
}

export async function protectionOf(
  scenario: SignatureScenario,
  prepared: Prepared,
): Promise<ChainProtectionView | null> {
  return (await scenario.envelope(prepared.director, prepared.contractId)).chain_protection;
}

/**
 * Trabajo con el dueño del esquema dentro de una transacción, para simular lo que la aplicación no
 * puede hacer: alterar la evidencia o dejar eventos como los anteriores al bloque.
 */
async function asSchemaOwner(
  tenantId: string,
  work: (client: pg.Client) => Promise<void>,
): Promise<void> {
  const client = await connect(integrationDatabase().migrationUrl);
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await work(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Cambia eventos saltándose las reglas de la evidencia (solo se agregan; todo evento nuevo lleva
 * sello) y las vuelve a dejar como estaban, en la misma transacción.
 */
async function alterEvents(
  tenantId: string,
  work: (client: pg.Client) => Promise<unknown>,
): Promise<void> {
  await asSchemaOwner(tenantId, async (client) => {
    const { rows } = await client.query<{ def: string }>(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
        WHERE conname = 'sig_events_mac_check'`,
    );
    await client.query('ALTER TABLE sig_events DROP CONSTRAINT sig_events_mac_check');
    await client.query('ALTER TABLE sig_events DISABLE TRIGGER sig_events_append_only');
    await work(client);
    await client.query('ALTER TABLE sig_events ENABLE TRIGGER sig_events_append_only');
    await client.query(
      `ALTER TABLE sig_events ADD CONSTRAINT sig_events_mac_check ${rows[0]?.def ?? ''}`,
    );
  });
}

/** Deja el proceso sin ningún sello, como los anteriores al bloque. */
export async function makeLegacy(tenantId: string, envelopeId: string): Promise<void> {
  await alterEvents(tenantId, async (client) => {
    await client.query(
      'UPDATE sig_events SET mac = NULL, mac_key_id = NULL WHERE envelope_id = $1::uuid',
      [envelopeId],
    );
    await client.query(
      'UPDATE sig_envelopes SET head_mac = NULL, head_mac_key_id = NULL WHERE id = $1::uuid',
      [envelopeId],
    );
  });
}

/** Cambia la IP de un evento. */
export async function tamperEvent(
  tenantId: string,
  envelopeId: string,
  sequence: number,
): Promise<void> {
  await alterEvents(tenantId, (client) =>
    client.query(
      `UPDATE sig_events SET ip = '10.9.9.9' WHERE envelope_id = $1::uuid AND sequence = $2`,
      [envelopeId, sequence],
    ),
  );
}

/** Quita los eventos del final y deja el proceso como si la cadena terminara en `keep`. */
export async function truncateChain(
  tenantId: string,
  envelopeId: string,
  keep: number,
): Promise<void> {
  await alterEvents(tenantId, async (client) => {
    await client.query('DELETE FROM sig_events WHERE envelope_id = $1::uuid AND sequence > $2', [
      envelopeId,
      keep,
    ]);
    await client.query(
      `UPDATE sig_envelopes SET event_count = $2,
              last_event_hash = (SELECT hash FROM sig_events
                                  WHERE envelope_id = $1::uuid AND sequence = $2)
        WHERE id = $1::uuid`,
      [envelopeId, keep],
    );
  });
}

/**
 * Sella una cadena y deja la constancia de la empresa como lo hace el comando, sin recorrer las
 * demás empresas de la base de pruebas.
 */
export async function sealDirectly(scenario: SignatureScenario, envelopeId: string): Promise<void> {
  const keys = signatureKeys();
  const at = scenario.clock.now();
  const tenantId = scenario.tenant.id;
  await tenantScope(
    scenario.db,
    tenantId,
  )(async (tx) => {
    const envelope = await tx.sigEnvelope.findUniqueOrThrow({ where: { id: envelopeId } });
    const content = {
      envelopeId,
      eventCount: envelope.eventCount,
      lastEventHash: envelope.lastEventHash,
      sealedAt: at,
    };
    // El comando de signature-key.int.test.ts pudo sellarla ya (la base de pruebas es compartida).
    if ((await tx.sigChainSeal.count({ where: { envelopeId, keyId: keys.keyId } })) === 0) {
      const seal = keys.chainMac(chainSealMessage(content));
      await tx.sigChainSeal.create({ data: { ...content, tenantId, ...seal } });
    }
    if ((await tx.sigKeyCheckpoint.count({ where: { keyId: keys.keyId } })) > 0) return;
    const checkpoint = keys.chainMac(keyCheckpointMessage({ tenantId, checkedAt: at }));
    await tx.sigKeyCheckpoint.create({ data: { tenantId, checkedAt: at, ...checkpoint } });
  });
}

/** Guarda en el firmante huellas hechas a mano, sin la llave. */
export async function forgeSignerHashes(
  scenario: SignatureScenario,
  signerId: string,
  data: { codeHash?: string; ticketHash?: string; linkTokenHash?: string },
): Promise<void> {
  const expiresAt = new Date(scenario.clock.now().getTime() + 5 * 60_000);
  await tenantScope(
    scenario.db,
    scenario.tenant.id,
  )((tx) =>
    tx.sigSigner.update({
      where: { id: signerId },
      data: {
        ...data,
        ...(data.codeHash === undefined ? {} : { codeExpiresAt: expiresAt }),
        ...(data.ticketHash === undefined ? {} : { ticketExpiresAt: expiresAt }),
      },
    }),
  );
}

/**
 * El operador de la plataforma suspende la empresa `doomed`, pide su eliminación y el trabajo la
 * borra 31 días después. Devuelve el estado final de la empresa.
 */
export async function purgeTenant(
  platform: SignatureScenario,
  doomed: SignatureScenario,
  director: Person,
): Promise<string> {
  await requestExport(doomed, director);
  await runTenantExportWork(workDeps(doomed));
  const op = await operator(platform, 'operador-llave');
  const reason = 'La empresa de prueba pidió cerrar su cuenta.';
  const tenantPath = `/v1/platform/tenants/${doomed.tenant.id}`;
  const active = await card(platform, op, doomed.tenant.id);
  await sendAs(platform, 'post', `${tenantPath}/suspend`, op.session, {
    body: { reason },
    version: active.version,
  });
  const suspended = await card(platform, op, doomed.tenant.id);
  const asked = await sendAs(platform, 'post', `${tenantPath}/deletion`, op.session, {
    body: { reason, confirm_tax_id: doomed.tenant.taxId },
    version: suspended.version,
  });
  if (asked.status !== 201) {
    throw new Error(`La eliminación respondió ${String(asked.status)}: ${asked.text}`);
  }
  await runTenantPurgeWork(workDeps(platform, later(platform, 31)));
  return (await card(platform, op, doomed.tenant.id)).status;
}
