import { randomBytes } from 'node:crypto';

import { signatureKeys } from '../../../platform/crypto/signature-keys.js';

// Huellas con llave del enlace de firma, del código de seis números y de la confirmación del código
// (B50, ADR-030). La base guarda solo la huella; sin SIGNATURE_HMAC_KEY no se puede fabricar una
// que sirva. Cada clase de valor lleva su prefijo, para que la huella de una no sirva por otra.
// Con una rotación, lo emitido con la llave anterior sigue sirviendo mientras esté configurada.

/** Un valor nuevo al azar para un enlace o una confirmación (256 bits). */
export function newSecret(): string {
  return randomBytes(32).toString('base64url');
}

function linkMessage(token: string): string {
  return `link\n${token}`;
}

function codeMessage(signerId: string, code: string): string {
  return `code\n${signerId}\n${code}`;
}

function ticketMessage(ticket: string): string {
  return `ticket\n${ticket}`;
}

/** Huella del enlace con la llave actual. */
export function linkTokenHash(token: string): string {
  return signatureKeys().linkHash(linkMessage(token));
}

/** Las huellas con que se busca un enlace: la llave actual primero, luego las anteriores. */
export function linkTokenCandidates(token: string): readonly string[] {
  return signatureKeys().linkHashes(linkMessage(token));
}

/** Huella del código, atada al firmante: el mismo código de otro firmante no sirve. */
export function codeHashOf(signerId: string, code: string): string {
  return signatureKeys().linkHash(codeMessage(signerId, code));
}

export function codeMatches(stored: string | null, signerId: string, code: string): boolean {
  return signatureKeys().linkMatches(stored, codeMessage(signerId, code));
}

export function ticketHashOf(ticket: string): string {
  return signatureKeys().linkHash(ticketMessage(ticket));
}

export function ticketMatches(stored: string | null, ticket: string): boolean {
  return signatureKeys().linkMatches(stored, ticketMessage(ticket));
}
