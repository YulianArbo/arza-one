import { randomBytes } from 'node:crypto';

import { expect } from 'vitest';

import type { TenantTransaction } from '../../../../src/platform/database/tenant-context.js';

// Enlaces de un solo uso para comprobar que desactivar una cuenta los vence (hallazgo T2 de la
// revisión de seguridad del 13/12/2026). Las huellas son ficticias: ningún enlace real sirve.

const HOUR_MS = 60 * 60 * 1000;

type InTenant = <T>(work: (tx: TenantTransaction) => Promise<T>) => Promise<T>;

export interface StoredLinks {
  readonly pending: readonly string[];
  readonly used: string;
  readonly expiresAt: Date;
}

/** Una invitación y una recuperación vigentes, y una recuperación ya usada. */
export async function storeLinks(
  inTenant: InTenant,
  owner: { readonly tenantId: string; readonly userId: string },
  now: Date,
): Promise<StoredLinks> {
  const expiresAt = new Date(now.getTime() + HOUR_MS);
  return inTenant(async (tx) => {
    const link = async (purpose: string, usedAt: Date | null): Promise<string> => {
      const tokenHash = randomBytes(32).toString('hex');
      const row = await tx.token.create({
        data: { ...owner, purpose, tokenHash, expiresAt, usedAt },
        select: { id: true },
      });
      return row.id;
    };
    const invitation = await link('invitation', null);
    const reset = await link('password_reset', null);
    const used = await link('password_reset', now);
    return { pending: [invitation, reset], used, expiresAt };
  });
}

/** Los enlaces vigentes vencieron a más tardar en `at`; el ya usado quedó como estaba. */
export async function expectLinksExpired(
  inTenant: InTenant,
  links: StoredLinks,
  at: Date,
): Promise<void> {
  const ids = [...links.pending, links.used];
  const rows = await inTenant((tx) => tx.token.findMany({ where: { id: { in: ids } } }));
  expect(rows).toHaveLength(ids.length);
  for (const row of rows) {
    if (row.id === links.used) expect(row.expiresAt).toEqual(links.expiresAt);
    else expect(row.expiresAt.getTime()).toBeLessThanOrEqual(at.getTime());
  }
}
