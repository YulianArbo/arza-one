import type { Redis } from 'ioredis';

// Tope de búsquedas de colaboradores por persona y por minuto (B52): impide recorrer la planta a
// punta de intentos. Valkey guarda solo el conteo, nunca lo que se buscó.

export const SEARCHES_PER_MINUTE = 20;
const WINDOW_MS = 60_000;

/** Suma una búsqueda y fija el vencimiento con la primera. KEYS[1] conteo · ARGV[1] vigencia. */
const RESERVE_SCRIPT = `
local used = redis.call('INCR', KEYS[1])
if used == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return used
`;

/** false si la persona ya llegó a su tope de este minuto. */
export async function reserveSearch(
  valkey: Pick<Redis, 'eval'>,
  who: { readonly tenantId: string; readonly userId: string },
): Promise<boolean> {
  const key = `arza:hr:search:${who.tenantId}:${who.userId}`;
  const used: unknown = await valkey.eval(RESERVE_SCRIPT, 1, key, WINDOW_MS);
  if (typeof used !== 'number') {
    throw new TypeError('Respuesta inesperada de Valkey al contar las búsquedas.');
  }
  return used <= SEARCHES_PER_MINUTE;
}
