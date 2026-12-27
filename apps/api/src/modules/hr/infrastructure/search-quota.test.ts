import { describe, expect, it } from 'vitest';

import { reserveSearch, SEARCHES_PER_MINUTE } from './search-quota.js';

const who = { tenantId: 'empresa', userId: 'persona' };
const valkeyWith = (answer: unknown) => ({ eval: () => Promise.resolve(answer) });

describe('tope de búsquedas de colaboradores', () => {
  it('permite hasta el tope y después niega', async () => {
    await expect(reserveSearch(valkeyWith(SEARCHES_PER_MINUTE), who)).resolves.toBe(true);
    await expect(reserveSearch(valkeyWith(SEARCHES_PER_MINUTE + 1), who)).resolves.toBe(false);
  });

  it('no deja pasar una respuesta que no entiende', async () => {
    await expect(reserveSearch(valkeyWith(null), who)).rejects.toThrow(TypeError);
  });
});
