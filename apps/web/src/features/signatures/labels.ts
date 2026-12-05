import {
  ENVELOPE_STATUSES,
  SIGNATURE_EVENTS,
  SIGNER_KINDS,
  SIGNER_STATUSES,
  type ChainProtectionView,
  type EnvelopeStatus,
  type SignerStatus,
} from '@arza/contracts';

import { formatDayOf } from '../../lib/format/date-time';

// Textos de la firma electrónica (B25). Las etiquetas vienen de los contratos; aquí, los tonos.

type Tone = 'neutral' | 'success' | 'warning' | 'destructive' | 'info';

export { ENVELOPE_STATUSES, SIGNATURE_EVENTS, SIGNER_KINDS, SIGNER_STATUSES };

export const ENVELOPE_TONES: Readonly<Record<EnvelopeStatus, Tone>> = {
  draft: 'neutral',
  sent: 'info',
  completed: 'success',
  rejected: 'destructive',
  expired: 'warning',
  cancelled: 'neutral',
};

export const SIGNER_TONES: Readonly<Record<SignerStatus, Tone>> = {
  waiting: 'neutral',
  pending: 'info',
  signed: 'success',
  rejected: 'destructive',
};

/** Protección de la cadena con la llave de la plataforma (B50, decisión 8). */
export function chainProtectionLabel(protection: ChainProtectionView): {
  readonly text: string;
  readonly tone: Tone;
} {
  switch (protection.status) {
    case 'protected':
      return { text: 'Cadena íntegra y protegida con la llave de la plataforma', tone: 'success' };
    case 'protected_since':
      return {
        text: `Íntegra; protegida desde el ${formatDayOf(protection.since)}`,
        tone: 'success',
      };
    case 'unkeyed':
      return { text: 'Íntegra, sin llave (anterior a este bloque)', tone: 'warning' };
    case 'mismatch':
      return { text: 'No coincide con la llave', tone: 'destructive' };
  }
}
