import { createHash } from 'node:crypto';

// Cadena de eventos de la firma (numeral 19.3): cada evento guarda la huella del anterior y su
// propia huella, calculada sobre sus datos y esa huella anterior. El primer eslabón parte de la
// huella del documento, así la cadena queda atada al PDF que se firma. Cambiar, quitar o reordenar
// un evento rompe todas las huellas que siguen.

export interface ChainLink {
  readonly envelopeId: string;
  readonly signerId: string | null;
  readonly sequence: number;
  readonly type: string;
  readonly ip: string | null;
  readonly userAgent: string | null;
  readonly occurredAt: Date;
  readonly details: Readonly<Record<string, string | number | boolean | null>>;
}

export interface StoredLink extends ChainLink {
  readonly prevHash: string;
  readonly hash: string;
}

/** Texto canónico del evento: claves en orden fijo, fechas en ISO 8601 UTC. */
function canonical(link: ChainLink): string {
  const details = Object.fromEntries(
    Object.entries(link.details).sort(([a], [b]) => a.localeCompare(b)),
  );
  return JSON.stringify([
    link.envelopeId,
    link.signerId,
    link.sequence,
    link.type,
    link.ip,
    link.userAgent,
    link.occurredAt.toISOString(),
    details,
  ]);
}

export function linkHash(prevHash: string, link: ChainLink): string {
  return createHash('sha256').update(prevHash).update('\n').update(canonical(link)).digest('hex');
}

/** La cadena está completa, en orden, y ningún evento cambió desde que se registró. */
export function chainIntact(genesis: string, links: readonly StoredLink[]): boolean {
  let previous = genesis;
  for (const [index, link] of links.entries()) {
    if (link.sequence !== index + 1 || link.prevHash !== previous) return false;
    if (linkHash(previous, link) !== link.hash) return false;
    previous = link.hash;
  }
  return true;
}

// Sello con llave (B50, ADR-030). La huella SHA-256 la puede recalcular cualquiera; el sello, solo
// quien tiene la llave de la plataforma. Se calcula sobre lo mismo que la huella: cambiar un byte
// del evento, o recalcular toda la cadena sin la llave, hace que el sello no coincida.

/** Texto que sella un evento: su huella anterior y su contenido canónico. */
export function eventMacMessage(prevHash: string, link: ChainLink): string {
  return `event\n${prevHash}\n${canonical(link)}`;
}

/** Lo que cubre el sello de una cadena anterior al bloque: hasta qué evento y desde cuándo. */
interface ChainSealContent {
  readonly envelopeId: string;
  readonly eventCount: number;
  readonly lastEventHash: string;
  readonly sealedAt: Date;
}

export function chainSealMessage(seal: ChainSealContent): string {
  return [
    'seal',
    seal.envelopeId,
    String(seal.eventCount),
    seal.lastEventHash,
    seal.sealedAt.toISOString(),
  ].join('\n');
}

export interface KeyedLink extends StoredLink {
  readonly mac: string | null;
  readonly macKeyId: string | null;
}

export interface StoredChainSeal extends ChainSealContent {
  readonly keyId: string;
  readonly mac: string;
}

/** Comprueba un sello con la llave que dice haberlo hecho. */
type MacCheck = (message: string, seal: { mac: string; keyId: string }) => boolean;

type ChainProtection =
  | { readonly status: 'protected' }
  | { readonly status: 'protected_since'; readonly since: Date }
  | { readonly status: 'unkeyed' }
  | { readonly status: 'mismatch' };

function eventMacsValid(genesis: string, links: readonly KeyedLink[], check: MacCheck): boolean {
  let previous = genesis;
  let keyed = false;
  for (const link of links) {
    if (link.mac === null || link.macKeyId === null) {
      // Desde el primer evento sellado, todos los siguientes deben estarlo (decisión 2).
      if (keyed) return false;
    } else {
      keyed = true;
      const seal = { mac: link.mac, keyId: link.macKeyId };
      if (!check(eventMacMessage(previous, link), seal)) return false;
    }
    previous = link.hash;
  }
  return true;
}

function sealMatches(seal: StoredChainSeal, links: readonly KeyedLink[], check: MacCheck): boolean {
  if (links[seal.eventCount - 1]?.hash !== seal.lastEventHash) return false;
  return check(chainSealMessage(seal), seal);
}

/**
 * Qué tan protegida está la cadena (decisión 8). Supone la cadena ya revisada con chainIntact; una
 * cadena que no está íntegra no coincide con la llave.
 */
export function chainProtection(
  input: {
    readonly genesis: string;
    readonly links: readonly KeyedLink[];
    readonly seals: readonly StoredChainSeal[];
    readonly intact: boolean;
  },
  check: MacCheck,
): ChainProtection {
  const { genesis, links, seals, intact } = input;
  if (!intact || !eventMacsValid(genesis, links, check)) return { status: 'mismatch' };
  if (!seals.every((seal) => sealMatches(seal, links, check))) return { status: 'mismatch' };
  const firstKeyed = links.findIndex((link) => link.mac !== null);
  const legacy = firstKeyed === -1 ? links.length : firstKeyed;
  if (legacy === 0) return { status: 'protected' };
  const covering = seals
    .filter((seal) => seal.eventCount >= legacy)
    .sort((a, b) => a.sealedAt.getTime() - b.sealedAt.getTime())[0];
  return covering === undefined
    ? { status: 'unkeyed' }
    : { status: 'protected_since', since: covering.sealedAt };
}
