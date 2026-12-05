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

/** Lo que cubre el sello del final de la cadena, guardado en el proceso. */
interface ChainHeadContent {
  readonly envelopeId: string;
  readonly eventCount: number;
  readonly lastEventHash: string;
}

export function chainHeadMessage(head: ChainHeadContent): string {
  return ['head', head.envelopeId, String(head.eventCount), head.lastEventHash].join('\n');
}

/** Lo que cubre la constancia de que la empresa ya selló sus cadenas anteriores. */
interface KeyCheckpointContent {
  readonly tenantId: string;
  readonly checkedAt: Date;
}

export function keyCheckpointMessage(checkpoint: KeyCheckpointContent): string {
  return ['checkpoint', checkpoint.tenantId, checkpoint.checkedAt.toISOString()].join('\n');
}

export interface StoredKeyCheckpoint extends KeyCheckpointContent {
  readonly keyId: string;
  readonly mac: string;
}

/** El sello del final de la cadena guardado en el proceso; vacío si nunca se hizo. */
export interface StoredChainHead {
  readonly mac: string | null;
  readonly keyId: string | null;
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

/** El sello del final cubre la cadena tal como está: cuántos eventos tiene y cuál es el último. */
function headMatches(input: ChainProtectionInput, check: MacCheck): boolean {
  const { head, links, genesis, envelopeId } = input;
  if (head.mac === null || head.keyId === null) return false;
  const lastEventHash = links.at(-1)?.hash ?? genesis;
  const message = chainHeadMessage({ envelopeId, eventCount: links.length, lastEventHash });
  return check(message, { mac: head.mac, keyId: head.keyId });
}

interface ChainProtectionInput {
  readonly envelopeId: string;
  readonly genesis: string;
  readonly links: readonly KeyedLink[];
  readonly seals: readonly StoredChainSeal[];
  readonly head: StoredChainHead;
  /** Constancias de la empresa de que ya selló sus cadenas anteriores. */
  readonly checkpoints: readonly StoredKeyCheckpoint[];
  readonly intact: boolean;
}

/** Lo que hace que una cadena no coincida con la llave, sin mirar todavía su parte anterior. */
function keyedPartMismatch(input: ChainProtectionInput, check: MacCheck): boolean {
  const { genesis, links, seals, intact } = input;
  if (!intact || !eventMacsValid(genesis, links, check)) return true;
  if (!seals.every((seal) => sealMatches(seal, links, check))) return true;
  // Una cadena con algo sellado lleva el sello de su final: quitarle eventos del final no coincide.
  const keyed = seals.length > 0 || links.some((link) => link.mac !== null);
  return keyed && !headMatches(input, check);
}

/**
 * Qué tan protegida está la cadena (decisión 8). Supone la cadena ya revisada con chainIntact; una
 * cadena que no está íntegra no coincide con la llave. Una cadena sin sello en una empresa que ya
 * selló sus cadenas anteriores tampoco coincide: ninguna cadena legítima queda así.
 */
export function chainProtection(input: ChainProtectionInput, check: MacCheck): ChainProtection {
  if (keyedPartMismatch(input, check)) return { status: 'mismatch' };
  const { links, seals, checkpoints } = input;
  const firstKeyed = links.findIndex((link) => link.mac !== null);
  const legacy = firstKeyed === -1 ? links.length : firstKeyed;
  if (legacy === 0) return { status: 'protected' };
  const covering = seals
    .filter((seal) => seal.eventCount >= legacy)
    .sort((a, b) => a.sealedAt.getTime() - b.sealedAt.getTime())[0];
  if (covering !== undefined) return { status: 'protected_since', since: covering.sealedAt };
  const checkpointed = checkpoints.some((checkpoint) =>
    check(keyCheckpointMessage(checkpoint), checkpoint),
  );
  return checkpointed ? { status: 'mismatch' } : { status: 'unkeyed' };
}
