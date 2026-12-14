import { randomBytes } from 'node:crypto';

import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { purgeExpiredAccessLogs } from '../../../src/modules/iam/index.js';
import type { DatabaseService } from '../../../src/platform/database/database.service.js';
import {
  apiDatabase,
  connect,
  createDatabaseService,
  createTenant,
  integrationDatabase,
  newTestTenant,
} from '../support/integration-database.js';
import { createUser, tenantScope, uniqueEmail } from './support/iam-fixtures.js';

// Retención de los registros de acceso (RE-PLT-006): sesiones vencidas e intentos de ingreso de
// más de dos años se borran; lo reciente se queda; cada empresa borra solo lo suyo y lo audita.
// Datos ficticios.

const DAY = 86_400_000;
const tenant = newTestTenant('retención acceso');
const other = newTestTenant('retención acceso otra');
const clock = { now: () => new Date() };
let database: DatabaseService;

beforeAll(async () => {
  database = createDatabaseService();
  await createTenant(database, tenant);
  await createTenant(database, other);
});

afterAll(async () => {
  await database.onModuleDestroy();
});

function ago(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

/** Una sesión que venció hace «days» días; devuelve su id. */
async function sessionExpired(tenantId: string, days: number): Promise<string> {
  const userId = await createUser(database, { tenantId, email: uniqueEmail('retencion') });
  const row = await tenantScope(
    database,
    tenantId,
  )((tx) =>
    tx.session.create({
      data: {
        tenantId,
        userId,
        tokenHash: randomBytes(32).toString('hex'),
        lastSeenAt: ago(days + 1),
        expiresAt: ago(days),
      },
    }),
  );
  return row.id;
}

/** Un intento de ingreso de hace «days» días. Solo el dueño del esquema los guarda. */
async function attemptAt(tenantId: string | null, days: number, email = uniqueEmail('intento')) {
  const id = uuidv7();
  const owner = await connect(integrationDatabase().migrationUrl);
  try {
    await owner.query(
      `INSERT INTO iam_login_attempts (id, tenant_id, email, succeeded, reason, occurred_at)
       VALUES ($1, $2, $3, false, 'bad_credentials', $4)`,
      [id, tenantId, email, ago(days)],
    );
  } finally {
    await owner.end();
  }
  return id;
}

async function exists(tenantId: string, ids: { session?: string; attempt?: string }) {
  return tenantScope(
    database,
    tenantId,
  )(async (tx) => ({
    session:
      ids.session === undefined
        ? null
        : (await tx.session.count({ where: { id: ids.session } })) > 0,
    attempt:
      ids.attempt === undefined
        ? null
        : (await tx.loginAttempt.count({ where: { id: ids.attempt } })) > 0,
  }));
}

describe('retención de los registros de acceso', () => {
  it('borra lo de más de dos años, deja lo reciente y lo audita', async () => {
    const old = {
      session: await sessionExpired(tenant.id, 800),
      attempt: await attemptAt(tenant.id, 800),
    };
    const recent = {
      session: await sessionExpired(tenant.id, 30),
      attempt: await attemptAt(tenant.id, 30),
    };
    const result = await purgeExpiredAccessLogs({ database: apiDatabase(), clock });
    expect(result.sessions).toBeGreaterThanOrEqual(1);
    expect(result.attempts).toBeGreaterThanOrEqual(1);
    expect(await exists(tenant.id, old)).toEqual({ session: false, attempt: false });
    expect(await exists(tenant.id, recent)).toEqual({ session: true, attempt: true });
    const audit = await tenantScope(
      database,
      tenant.id,
    )((tx) => tx.auditEvent.findFirst({ where: { action: 'iam.access_log.purge' } }));
    expect(audit?.result).toBe('success');
  });

  it('borra también los intentos con correos de ninguna empresa', async () => {
    const email = uniqueEmail('fantasma');
    await attemptAt(null, 800, email);
    await purgeExpiredAccessLogs({ database: apiDatabase(), clock });
    const owner = await connect(integrationDatabase().migrationUrl);
    try {
      const left = await owner.query(
        'SELECT count(*)::int AS n FROM iam_login_attempts WHERE email = $1',
        [email],
      );
      expect(left.rows[0]).toEqual({ n: 0 });
    } finally {
      await owner.end();
    }
  });
});

describe('los borrados de acceso están protegidos', () => {
  it('la función de borrado solo toca la empresa de la transacción (aislamiento)', async () => {
    const mine = await sessionExpired(tenant.id, 800);
    const theirs = await sessionExpired(other.id, 800);
    await tenantScope(
      database,
      tenant.id,
    )((tx) => tx.$queryRaw`SELECT * FROM iam_purge_access_logs(${ago(730)}::timestamptz)`);
    expect((await exists(tenant.id, { session: mine })).session).toBe(false);
    expect((await exists(other.id, { session: theirs })).session).toBe(true);
  });

  it('sin empresa en la transacción la función se niega a borrar', async () => {
    await expect(
      database.withoutTenant((tx) => tx.$queryRaw`SELECT * FROM iam_purge_access_logs(now())`),
    ).rejects.toThrow(/requires a tenant/u);
  });

  it('la aplicación no puede borrar sesiones por su cuenta (permiso denegado)', async () => {
    const id = await sessionExpired(tenant.id, 800);
    const app = await connect(integrationDatabase().appUrl);
    try {
      await expect(app.query('DELETE FROM iam_sessions WHERE id = $1', [id])).rejects.toThrow(
        /permission denied/u,
      );
    } finally {
      await app.end();
    }
  });
});
