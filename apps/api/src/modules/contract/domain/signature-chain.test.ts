import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { SignatureKeys } from '../../../platform/crypto/signature-keys.js';
import {
  chainIntact,
  chainProtection,
  chainSealMessage,
  eventMacMessage,
  linkHash,
  type ChainLink,
  type KeyedLink,
  type StoredChainSeal,
  type StoredLink,
} from './signature-chain.js';

const GENESIS = createHash('sha256').update('documento').digest('hex');

function chainOf(links: readonly ChainLink[]): StoredLink[] {
  let previous = GENESIS;
  return links.map((link) => {
    const hash = linkHash(previous, link);
    const stored = { ...link, prevHash: previous, hash };
    previous = hash;
    return stored;
  });
}

function event(sequence: number, type: string): ChainLink {
  return {
    envelopeId: '0195f3a2-7c41-7b9e-9d2a-3f4e5a6b7c8d',
    signerId: null,
    sequence,
    type,
    ip: '190.0.0.1',
    userAgent: 'Navegador',
    occurredAt: new Date(Date.UTC(2026, 9, 30, 15, sequence)),
    details: { b: 1, a: 'x' },
  };
}

const CHAIN = chainOf([event(1, 'created'), event(2, 'sent'), event(3, 'signed')]);

describe('cadena de eventos de la firma', () => {
  it('una cadena sin cambios está intacta', () => {
    expect(chainIntact(GENESIS, CHAIN)).toBe(true);
    expect(chainIntact(GENESIS, [])).toBe(true);
  });

  it('el orden de las claves de los detalles no cambia la huella', () => {
    const first = event(1, 'created');
    const reordered = { ...first, details: { a: 'x', b: 1 } };
    expect(linkHash(GENESIS, reordered)).toBe(linkHash(GENESIS, first));
  });

  it('cambiar un dato de un evento rompe la cadena', () => {
    const [first, second, third] = CHAIN;
    if (first === undefined || second === undefined || third === undefined) throw new Error('');
    expect(chainIntact(GENESIS, [first, { ...second, ip: '10.0.0.1' }, third])).toBe(false);
    expect(chainIntact(GENESIS, [first, second, { ...third, type: 'rejected' }])).toBe(false);
  });

  it('quitar o reordenar un evento rompe la cadena', () => {
    const [first, second, third] = CHAIN;
    if (first === undefined || second === undefined || third === undefined) throw new Error('');
    expect(chainIntact(GENESIS, [first, third])).toBe(false);
    expect(chainIntact(GENESIS, [second, first, third])).toBe(false);
  });

  it('la cadena queda atada al documento: con otra huella de origen no cuadra', () => {
    const other = createHash('sha256').update('otro documento').digest('hex');
    expect(chainIntact(other, CHAIN)).toBe(false);
  });
});

// Llaves ficticias (CLAUDE.md: nunca valores reales).
const KEYS = new SignatureKeys('ficticia-actual-ficticia-actual-ficticia');
const OTHER = new SignatureKeys('ficticia-otra-ficticia-otra-ficticia-otra');
const check = (message: string, seal: { mac: string; keyId: string }) =>
  KEYS.chainMacValid(message, seal);

/** Sella con la llave los eventos desde la posición `from` (los anteriores quedan sin sello). */
function keyed(chain: readonly StoredLink[], from = 0, keys = KEYS): KeyedLink[] {
  return chain.map((link, index) => {
    if (index < from) return { ...link, mac: null, macKeyId: null };
    const { mac, keyId } = keys.chainMac(eventMacMessage(link.prevHash, link));
    return { ...link, mac, macKeyId: keyId };
  });
}

function sealOf(chain: readonly StoredLink[], count: number, keys = KEYS): StoredChainSeal {
  const content = {
    envelopeId: event(1, 'created').envelopeId,
    eventCount: count,
    lastEventHash: chain[count - 1]?.hash ?? '',
    sealedAt: new Date(Date.UTC(2026, 11, 8, 3, 30)),
  };
  const { mac, keyId } = keys.chainMac(chainSealMessage(content));
  return { ...content, mac, keyId };
}

function protection(links: readonly KeyedLink[], seals: readonly StoredChainSeal[] = []) {
  return chainProtection(
    { genesis: GENESIS, links, seals, intact: chainIntact(GENESIS, links) },
    check,
  );
}

describe('protección de la cadena con la llave (B50)', () => {
  it('todos los eventos sellados: protegida', () => {
    expect(protection(keyed(CHAIN))).toEqual({ status: 'protected' });
    expect(protection([])).toEqual({ status: 'protected' });
  });

  it('anterior al bloque y sin sellar: sin llave', () => {
    expect(protection(keyed(CHAIN, 3))).toEqual({ status: 'unkeyed' });
  });

  it('anterior al bloque y sellada después: protegida desde la fecha del sello', () => {
    const seal = sealOf(CHAIN, 2);
    expect(protection(keyed(CHAIN, 2), [seal])).toEqual({
      status: 'protected_since',
      since: seal.sealedAt,
    });
    // Un sello que cubre menos que la parte sin llave no protege la cadena.
    expect(protection(keyed(CHAIN, 3), [sealOf(CHAIN, 2)])).toEqual({ status: 'unkeyed' });
  });
});

describe('protección de la cadena con la llave: alteraciones (B50)', () => {
  it('un byte cambiado en un evento: no coincide', () => {
    const links = keyed(CHAIN);
    const altered = links.map((link, index) => (index === 1 ? { ...link, ip: '190.0.0.2' } : link));
    expect(protection(altered)).toEqual({ status: 'mismatch' });
  });

  it('la cadena recalculada entera sin la llave: no coincide', () => {
    const rewritten = chainOf([event(1, 'created'), event(2, 'rejected'), event(3, 'signed')]);
    const sealed = keyed(CHAIN);
    const forged = rewritten.map((link, index) => ({
      ...link,
      mac: sealed[index]?.mac ?? null,
      macKeyId: sealed[index]?.macKeyId ?? null,
    }));
    expect(chainIntact(GENESIS, forged)).toBe(true);
    expect(protection(forged)).toEqual({ status: 'mismatch' });
    // Lo mismo con una cadena anterior sellada: el sello ya no coincide con su último evento.
    expect(protection(keyed(rewritten, 3), [sealOf(CHAIN, 3)])).toEqual({ status: 'mismatch' });
  });

  it('sellada con otra llave: no coincide', () => {
    expect(protection(keyed(CHAIN, 0, OTHER))).toEqual({ status: 'mismatch' });
    expect(protection(keyed(CHAIN, 3), [sealOf(CHAIN, 3, OTHER)])).toEqual({ status: 'mismatch' });
  });

  it('un evento sin sello después de uno sellado: no coincide', () => {
    const links = keyed(CHAIN);
    const gap = links.map((link, index) =>
      index === 2 ? { ...link, mac: null, macKeyId: null } : link,
    );
    expect(protection(gap)).toEqual({ status: 'mismatch' });
  });

  it('una cadena que no está íntegra no coincide con la llave', () => {
    expect(
      chainProtection({ genesis: GENESIS, links: keyed(CHAIN), seals: [], intact: false }, check),
    ).toEqual({ status: 'mismatch' });
  });
});
