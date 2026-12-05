import { afterEach, describe, expect, it } from 'vitest';

import { sealSignatureChains } from '../../../src/modules/contract/application/signature-chain-seals.js';
import {
  configureSignatureKeys,
  signatureKeys,
  SignatureKeys,
} from '../../../src/platform/crypto/signature-keys.js';
import { auditActions, errorCode, tenantScope } from '../iam/support/iam-fixtures.js';
import {
  clientEmail,
  forgeSignerHashes,
  makeLegacy,
  NEW_KEY,
  plainSha256,
  protectionOf,
  tamperEvent,
  TEST_KEY,
  truncateChain,
} from './support/signature-key-steps.js';
import { SignatureScenario } from './support/signature-scenario.js';

// Llave de la firma electrónica (B50, ADR-030): huellas con llave del enlace, el código y la
// confirmación; rotación; sello por evento; sello de las cadenas anteriores, con auditoría. Permiso,
// aislamiento y eliminación de empresas están en signature-key-access.int.test.ts. Datos ficticios.

const scenario = new SignatureScenario('firma llave');
const original = new SignatureKeys(TEST_KEY);
afterEach(() => {
  configureSignatureKeys(original);
});

describe('huellas con llave del enlace, el código y la confirmación', () => {
  it('la base guarda huellas con llave; una huella sin llave no sirve', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    const email = clientEmail(prepared);
    const token = scenario.linkOf(email);
    const signer = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) => tx.sigSigner.findFirstOrThrow({ where: { envelopeId: prepared.envelopeId, email } }));
    expect(signer.linkTokenHash).toMatch(/^[0-9a-f]{64}$/u);
    expect(signer.linkTokenHash).not.toBe(plainSha256(token));

    // Código: una huella hecha sin la llave no valida el código.
    expect((await scenario.publicSign('code', { token })).status).toBe(204);
    await scenario.signatureWork();
    const code = '123456';
    await forgeSignerHashes(scenario, signer.id, { codeHash: plainSha256(`${signer.id}:${code}`) });
    const verified = await scenario.publicSign('verify-code', { token, code });
    expect(errorCode(verified)).toBe('SIGNATURE_CODE_INVALID');

    // Confirmación: una huella sin llave no abre el documento.
    const ticket = 'confirmacion-ficticia-sin-llave-confirmacion';
    await forgeSignerHashes(scenario, signer.id, { ticketHash: plainSha256(ticket) });
    const document = await scenario.publicSign('document', {
      token,
      ticket,
      document: 'original',
      disposition: 'inline',
    });
    expect(errorCode(document)).toBe('SIGNATURE_CODE_EXPIRED');

    // Enlace: una huella sin llave no encuentra el enlace.
    const forgedToken = 'enlace-ficticio-sin-llave-enlace-ficticio';
    await forgeSignerHashes(scenario, signer.id, { linkTokenHash: plainSha256(forgedToken) });
    expect(errorCode(await scenario.publicSign('open', { token: forgedToken }))).toBe(
      'SIGNATURE_LINK_INVALID',
    );
  });
});

describe('rotación de la llave', () => {
  it('después de rotar, el enlace hecho con la llave anterior abre solo si está configurada', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    const token = scenario.linkOf(clientEmail(prepared));
    configureSignatureKeys(new SignatureKeys(NEW_KEY));
    expect(errorCode(await scenario.publicSign('open', { token }))).toBe('SIGNATURE_LINK_INVALID');
    configureSignatureKeys(new SignatureKeys(NEW_KEY, [TEST_KEY]));
    const opened = await scenario.publicSign('open', { token });
    expect(opened.status, opened.text).toBe(200);
    // Lo nuevo se hace con la llave nueva: el recorrido sigue hasta firmar.
    await scenario.clientSigns(clientEmail(prepared));
    const events = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) => tx.sigEvent.findMany({ where: { envelopeId: prepared.envelopeId } }));
    expect(new Set(events.map((event) => event.macKeyId))).toEqual(
      new Set([original.keyId, signatureKeys().keyId]),
    );
    expect((await protectionOf(scenario, prepared))?.status).toBe('protected');
  });
});

describe('sello por evento de la cadena', () => {
  it('cada evento nuevo queda sellado y la base rechaza uno sin sello', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    const scope = tenantScope(scenario.db, scenario.tenant.id);
    const events = await scope((tx) =>
      tx.sigEvent.findMany({ where: { envelopeId: prepared.envelopeId } }),
    );
    expect(events.length).toBeGreaterThan(1);
    for (const event of events) {
      expect(event.mac).toMatch(/^[0-9a-f]{64}$/u);
      expect(event.macKeyId).toBe(original.keyId);
    }
    expect(await protectionOf(scenario, prepared)).toEqual({ status: 'protected', since: null });
    const unsealed = scope((tx) =>
      tx.sigEvent.create({
        data: {
          tenantId: scenario.tenant.id,
          envelopeId: prepared.envelopeId,
          signerId: null,
          sequence: events.length + 1,
          type: 'reminded',
          occurredAt: scenario.clock.now(),
          prevHash: 'a'.repeat(64),
          hash: 'b'.repeat(64),
        },
      }),
    );
    await expect(unsealed).rejects.toThrow(/sig_events_mac_check/u);
  });
});

describe('alteración de la cadena', () => {
  it('un byte cambiado en un evento, o verificar con otra llave, no coincide con la llave', async () => {
    const first = await scenario.sentEnvelope(await scenario.sales());
    configureSignatureKeys(new SignatureKeys(NEW_KEY));
    expect(await protectionOf(scenario, first)).toEqual({ status: 'mismatch', since: null });
    configureSignatureKeys(original);
    await tamperEvent(scenario.tenant.id, first.envelopeId, 2);
    const envelope = await scenario.envelope(first.director, first.contractId);
    expect(envelope.chain_intact).toBe(false);
    expect(envelope.chain_protection).toEqual({ status: 'mismatch', since: null });
  });
});

describe('cadenas anteriores al bloque', () => {
  it('sin sellar dicen «sin llave»; el comando las sella una vez, con auditoría', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    await makeLegacy(scenario.tenant.id, prepared.envelopeId);
    expect(await protectionOf(scenario, prepared)).toEqual({ status: 'unkeyed', since: null });

    const sealedAt = scenario.clock.now();
    const firstRun = await sealSignatureChains(scenario.db, scenario.clock);
    expect(firstRun.sealed).toBeGreaterThanOrEqual(1);
    expect(firstRun.notIntact).toBe(0);
    expect((await sealSignatureChains(scenario.db, scenario.clock)).sealed).toBe(0);

    const seals = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) => tx.sigChainSeal.findMany({ where: { envelopeId: prepared.envelopeId } }));
    expect(seals.map((seal) => seal.keyId)).toEqual([original.keyId]);
    const actions = await auditActions(scenario.db, scenario.tenant.id, prepared.envelopeId);
    expect(actions.filter((action) => action === 'signature.chain.seal:success')).toHaveLength(1);
    const checkpoints = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) => tx.sigKeyCheckpoint.findMany());
    expect(checkpoints.map((checkpoint) => checkpoint.keyId)).toEqual([original.keyId]);
    const checked = await auditActions(scenario.db, scenario.tenant.id, checkpoints[0]?.id ?? '');
    expect(checked).toEqual(['signature.key.checkpoint:success']);
    expect(await protectionOf(scenario, prepared)).toEqual({
      status: 'protected_since',
      since: sealedAt.toISOString(),
    });

    // Lo que pasa después del sello queda sellado evento por evento: sigue protegida.
    await scenario.clientSigns(clientEmail(prepared));
    expect((await protectionOf(scenario, prepared))?.status).toBe('protected_since');
  });
});

describe('cadenas anteriores alteradas', () => {
  it('una cadena anterior alterada no se sella', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    await makeLegacy(scenario.tenant.id, prepared.envelopeId);
    await tamperEvent(scenario.tenant.id, prepared.envelopeId, 1);
    const result = await sealSignatureChains(scenario.db, scenario.clock);
    expect(result.notIntact).toBeGreaterThanOrEqual(1);
    const seals = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) => tx.sigChainSeal.findMany({ where: { envelopeId: prepared.envelopeId } }));
    expect(seals).toEqual([]);
    expect(await protectionOf(scenario, prepared)).toEqual({ status: 'mismatch', since: null });
  });
});

describe('cadenas recortadas o sin sellos', () => {
  it('quitar eventos del final de una cadena sellada no coincide con la llave', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    await scenario.clientSigns(clientEmail(prepared));
    const before = await scenario.envelope(prepared.director, prepared.contractId);
    expect(before.chain_protection?.status).toBe('protected');
    await truncateChain(scenario.tenant.id, prepared.envelopeId, before.events.length - 1);
    const after = await scenario.envelope(prepared.director, prepared.contractId);
    expect(after.chain_intact).toBe(true);
    expect(after.chain_protection).toEqual({ status: 'mismatch', since: null });
  });

  it('después de la constancia de la empresa, una cadena sin sellos no coincide', async () => {
    // La constancia de esta empresa la dejó el comando en «cadenas anteriores al bloque».
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    await makeLegacy(scenario.tenant.id, prepared.envelopeId);
    expect(await protectionOf(scenario, prepared)).toEqual({ status: 'mismatch', since: null });
  });
});
