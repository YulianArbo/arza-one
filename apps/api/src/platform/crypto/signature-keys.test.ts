import { describe, expect, it } from 'vitest';

import { sameDigest, SIGNATURE_KEY_ID_PATTERN, SignatureKeys } from './signature-keys.js';

// Llaves ficticias (CLAUDE.md: nunca valores reales).
const CURRENT = 'ficticia-actual-ficticia-actual-ficticia';
const PREVIOUS = 'ficticia-anterior-ficticia-anterior-ficticia';

describe('llaves de la firma electrónica (B50)', () => {
  it('el identificador no revela la llave y es estable', () => {
    const keys = new SignatureKeys(CURRENT);
    expect(keys.keyId).toMatch(SIGNATURE_KEY_ID_PATTERN);
    expect(new SignatureKeys(CURRENT).keyId).toBe(keys.keyId);
    expect(new SignatureKeys(PREVIOUS).keyId).not.toBe(keys.keyId);
    expect(CURRENT).not.toContain(keys.keyId);
  });

  it('la huella del enlace depende de la llave', () => {
    const keys = new SignatureKeys(CURRENT);
    expect(keys.linkHash('token')).toMatch(/^[0-9a-f]{64}$/u);
    expect(keys.linkHash('token')).not.toBe(new SignatureKeys(PREVIOUS).linkHash('token'));
  });

  it('con la llave anterior configurada, lo hecho con ella sigue coincidiendo', () => {
    const before = new SignatureKeys(PREVIOUS);
    const stored = before.linkHash('token');
    expect(new SignatureKeys(CURRENT).linkMatches(stored, 'token')).toBe(false);
    const rotated = new SignatureKeys(CURRENT, [PREVIOUS]);
    expect(rotated.linkMatches(stored, 'token')).toBe(true);
    expect(rotated.linkMatches(stored, 'otro')).toBe(false);
    expect(rotated.linkHashes('token')[0]).toBe(rotated.linkHash('token'));
    expect(rotated.keyIds).toEqual([rotated.keyId, before.keyId]);
  });
});

describe('sello de la cadena con la llave (B50)', () => {
  it('las llaves de enlaces y de cadena son distintas', () => {
    const keys = new SignatureKeys(CURRENT);
    expect(keys.chainMac('mensaje').mac).not.toBe(keys.linkHash('mensaje'));
  });

  it('el sello de la cadena falla con otro mensaje, otra llave o una llave desconocida', () => {
    const keys = new SignatureKeys(CURRENT, [PREVIOUS]);
    const seal = keys.chainMac('mensaje');
    expect(keys.chainMacValid('mensaje', seal)).toBe(true);
    expect(keys.chainMacValid('mensajE', seal)).toBe(false);
    expect(new SignatureKeys(PREVIOUS).chainMacValid('mensaje', seal)).toBe(false);
    const old = new SignatureKeys(PREVIOUS).chainMac('mensaje');
    expect(keys.chainMacValid('mensaje', old)).toBe(true);
    expect(keys.chainMacValid('mensaje', { ...old, keyId: '0'.repeat(16) })).toBe(false);
  });

  it('compara huellas sin aceptar vacías ni de otro largo', () => {
    expect(sameDigest(null, 'a')).toBe(false);
    expect(sameDigest('ab', 'abc')).toBe(false);
    expect(sameDigest('abc', 'abc')).toBe(true);
  });
});
