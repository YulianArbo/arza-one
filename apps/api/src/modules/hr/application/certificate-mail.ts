import { CERTIFICATE_LINK_DAYS } from '@arza/contracts';
import { printedDate } from '@arza/templates';

import { signatureKeys } from '../../../platform/crypto/signature-keys.js';
import { bogotaToday, type CompanyIdentity } from '../../core/index.js';

// El correo del certificado laboral del personal retirado (B51, decisión 34): un enlace a la página
// de descarga que vale 30 días. La llave solo existe en el correo; la base guarda su huella con la
// llave de los enlaces, con su propio prefijo, para que no sirva como enlace de firma.

export interface CertificateMail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

function linkMessage(token: string): string {
  return `hr-certificate\n${token}`;
}

/** Huella del enlace con la llave actual. */
export function certificateLinkHash(token: string): string {
  return signatureKeys().linkHash(linkMessage(token));
}

/** Las huellas con que se busca un enlace: la llave actual primero, luego las anteriores. */
export function certificateLinkCandidates(token: string): readonly string[] {
  return signatureKeys().linkHashes(linkMessage(token));
}

/** La llave va después de «#», que el navegador no envía. */
export function certificateUrl(appUrl: string, token: string): string {
  const url = new URL('/certificado-laboral', appUrl);
  url.hash = `token=${token}`;
  return url.toString();
}

export function certificateExpiry(at: Date): Date {
  return new Date(at.getTime() + CERTIFICATE_LINK_DAYS * 86_400_000);
}

export function certificateMail(input: {
  readonly to: string;
  readonly name: string;
  readonly code: string;
  readonly company: CompanyIdentity;
  readonly url: string;
  readonly expiresAt: Date;
}): CertificateMail {
  const { company } = input;
  return {
    to: input.to,
    subject: `Su certificado laboral ${input.code} de ${company.legalName}`,
    text: [
      `Hola, ${input.name}:`,
      '',
      `${company.legalName} expidió su certificado laboral ${input.code}.`,
      '',
      'Descárguelo en este enlace. Es personal: no lo reenvíe.',
      '',
      input.url,
      '',
      `El enlace vale hasta el ${printedDate(bogotaToday(input.expiresAt))}. Después, pídalo de nuevo a Talento Humano.`,
      '',
      'Si no esperaba este correo, ignórelo.',
      '',
      `${company.legalName} · NIT ${company.taxId}`,
      'Este es un correo automático de ARZA ONE; no lo responda.',
    ].join('\n'),
  };
}
