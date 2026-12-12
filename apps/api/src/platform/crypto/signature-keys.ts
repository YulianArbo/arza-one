import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';

// Llave de la firma electrónica (anexo F, B50, ADR-030). De SIGNATURE_HMAC_KEY salen dos llaves
// internas: una para las huellas de los enlaces, códigos y confirmaciones, y otra para el sello de
// la cadena de evidencia. Usar una llave distinta para cada cosa evita que un valor de una sirva en
// la otra. El identificador de la llave se puede registrar y guardar: no permite deducirla.

const KEY_BYTES = 32;
const ID_BYTES = 8;
const LINK_INFO = 'arza-one/signature/links/v1';
const CHAIN_INFO = 'arza-one/signature/chain/v1';
const ID_INFO = 'arza-one/signature/key-id/v1';

/** Forma del identificador de una llave: 16 caracteres hexadecimales. */
export const SIGNATURE_KEY_ID_PATTERN = /^[0-9a-f]{16}$/u;

interface KeyMaterial {
  readonly id: string;
  readonly link: Buffer;
  readonly chain: Buffer;
}

function derive(secret: string, info: string, bytes: number): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(0), info, bytes));
}

function materialOf(secret: string): KeyMaterial {
  return {
    id: derive(secret, ID_INFO, ID_BYTES).toString('hex'),
    link: derive(secret, LINK_INFO, KEY_BYTES),
    chain: derive(secret, CHAIN_INFO, KEY_BYTES),
  };
}

function hmacHex(key: Buffer, value: string): string {
  return createHmac('sha256', key).update(value).digest('hex');
}

/** Compara dos huellas sin revelar por el tiempo cuántos caracteres coinciden. */
export function sameDigest(stored: string | null, candidate: string): boolean {
  if (stored?.length !== candidate.length) return false;
  return timingSafeEqual(Buffer.from(stored), Buffer.from(candidate));
}

interface ChainMac {
  readonly mac: string;
  readonly keyId: string;
}

/**
 * Las llaves de la firma: la actual, con la que se hace todo lo nuevo, y las anteriores
 * (SIGNATURE_HMAC_KEY_PREVIOUS), que solo sirven para comprobar lo hecho antes de una rotación.
 */
export class SignatureKeys {
  private readonly current: KeyMaterial;
  private readonly all: readonly KeyMaterial[];

  constructor(current: string, previous: readonly string[] = []) {
    this.current = materialOf(current);
    this.all = [this.current, ...previous.map(materialOf)];
  }

  /** Identificador de la llave actual. */
  get keyId(): string {
    return this.current.id;
  }

  /** Identificadores de todas las llaves configuradas, la actual primero. */
  get keyIds(): readonly string[] {
    return this.all.map((key) => key.id);
  }

  /** Huella con llave de un enlace, un código o una confirmación, con la llave actual. */
  linkHash(value: string): string {
    return hmacHex(this.current.link, value);
  }

  /** Las huellas posibles del mismo valor con cada llave, la actual primero. */
  linkHashes(value: string): readonly string[] {
    return this.all.map((key) => hmacHex(key.link, value));
  }

  /** El valor coincide con la huella guardada con alguna de las llaves. */
  linkMatches(stored: string | null, value: string): boolean {
    return this.linkHashes(value).some((candidate) => sameDigest(stored, candidate));
  }

  /** Sello de la cadena con la llave actual. */
  chainMac(message: string): ChainMac {
    return { mac: hmacHex(this.current.chain, message), keyId: this.current.id };
  }

  /** El sello corresponde al mensaje con la llave que dice; false si esa llave no está. */
  chainMacValid(message: string, seal: ChainMac): boolean {
    const key = this.all.find((candidate) => candidate.id === seal.keyId);
    if (key === undefined) return false;
    return sameDigest(seal.mac, hmacHex(key.chain, message));
  }
}

// Las llaves se fijan una vez al arrancar: la API en el módulo de contratos y el worker en su
// arranque. La firma se escribe desde muchos flujos (contratos, préstamos, contratación, flujos de
// trabajo y trabajos del worker); todos toman las llaves de aquí. Si nadie las fijó, se detiene.
let configured: SignatureKeys | undefined;

export function configureSignatureKeys(keys: SignatureKeys): void {
  configured = keys;
}

export function signatureKeys(): SignatureKeys {
  if (configured === undefined) {
    throw new Error('La llave de la firma electrónica no está configurada (SIGNATURE_HMAC_KEY).');
  }
  return configured;
}
