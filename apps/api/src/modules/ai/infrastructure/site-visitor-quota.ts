import { createHash } from 'node:crypto';

import type { Redis } from 'ioredis';

import { bogotaStartOf, bogotaToday } from '../../core/index.js';

// Tope diario de respuestas con IA por visitante del chat público (hallazgo C1 de la revisión de
// seguridad del 13/12/2026). Así un solo visitante no agota el cupo de toda la empresa. Valkey
// guarda solo la huella de la dirección, el conteo y su vencimiento al terminar el día de Bogotá;
// nunca la dirección ni la pregunta.

const KEY_PREFIX = 'arza:ai:site-visitor';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Margen para que el conteo no venza antes de medianoche si los relojes difieren un poco. */
const EXPIRY_MARGIN_MS = 60 * 60 * 1000;

/** Suma un uso y fija el vencimiento solo con el primero. KEYS[1] conteo · ARGV[1] vigencia (ms). */
const RESERVE_SCRIPT = `
local used = redis.call('INCR', KEYS[1])
if used == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return used
`;

interface VisitorUse {
  readonly tenantId: string;
  /** Dirección del visitante; sin dirección, todos comparten un mismo conteo. */
  readonly ip: string | null;
  readonly now: Date;
  readonly limit: number;
}

function keyOf(tenantId: string, day: string, ip: string | null): string {
  const visitor = createHash('sha256')
    .update(`${tenantId}|${day}|${ip ?? 'sin-direccion'}`)
    .digest('hex');
  return `${KEY_PREFIX}:${visitor}`;
}

/** Reserva un uso del visitante para hoy. false si ya llegó a su tope del día. */
export async function reserveVisitorUse(
  valkey: Pick<Redis, 'eval'>,
  use: VisitorUse,
): Promise<boolean> {
  const day = bogotaToday(use.now);
  const endsAt = bogotaStartOf(day).getTime() + DAY_MS;
  const ttl = Math.max(endsAt - use.now.getTime(), 0) + EXPIRY_MARGIN_MS;
  const used: unknown = await valkey.eval(RESERVE_SCRIPT, 1, keyOf(use.tenantId, day, use.ip), ttl);
  if (typeof used !== 'number') {
    throw new TypeError('Respuesta inesperada de Valkey al contar los usos del visitante.');
  }
  return used <= use.limit;
}
