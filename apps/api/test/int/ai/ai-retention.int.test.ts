import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { purgeExpiredAiRequests } from '../../../src/modules/ai/index.js';
import type { DatabaseService } from '../../../src/platform/database/database.service.js';
import type { TenantTransaction } from '../../../src/platform/database/tenant-context.js';
import {
  apiDatabase,
  connect,
  createDatabaseService,
  createTenant,
  integrationDatabase,
  newTestTenant,
} from '../support/integration-database.js';
import { tenantScope } from '../iam/support/iam-fixtures.js';

// Retención del registro de usos del asistente (RE-PLT-008): se borra a los tres años. La base fija
// la fecha de creación al guardar: para el trabajo diario la prueba lleva un uso al pasado como dueño
// del esquema; el aislamiento se prueba con la función y una fecha futura. Datos ficticios.

const tenant = newTestTenant('retención IA');
const other = newTestTenant('retención IA otra');
let database: DatabaseService;

beforeAll(async () => {
  database = createDatabaseService();
  await createTenant(database, tenant);
  await createTenant(database, other);
});

afterAll(async () => {
  await database.onModuleDestroy();
});

function inTenant<T>(tenantId: string, work: (tx: TenantTransaction) => Promise<T>): Promise<T> {
  return tenantScope(database, tenantId)(work);
}

async function used(tenantId: string): Promise<string> {
  const row = await inTenant(tenantId, (tx) =>
    tx.aiRequest.create({
      data: {
        tenantId,
        useCase: 'site_answer',
        provider: 'rehearsal',
        model: 'ensayo-local',
        inputClass: 'none',
        outcome: 'answered',
      },
    }),
  );
  return row.id;
}

/**
 * Lleva un uso al pasado. El disparador de columnas de control no deja cambiar created_at, así que
 * el dueño del esquema lo apaga y lo vuelve a encender dentro de la misma transacción.
 */
async function backdate(tenantId: string, id: string, days: number): Promise<void> {
  const owner = await connect(integrationDatabase().migrationUrl);
  try {
    await owner.query('BEGIN');
    await owner.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await owner.query('ALTER TABLE ai_requests DISABLE TRIGGER ai_requests_control_columns');
    await owner.query(
      'UPDATE ai_requests SET created_at = now() - make_interval(days => $2::int) WHERE id = $1::uuid',
      [id, days],
    );
    await owner.query('ALTER TABLE ai_requests ENABLE TRIGGER ai_requests_control_columns');
    await owner.query('COMMIT');
  } catch (error) {
    await owner.query('ROLLBACK');
    throw error;
  } finally {
    await owner.end();
  }
}

async function exists(tenantId: string, id: string): Promise<boolean> {
  return (await inTenant(tenantId, (tx) => tx.aiRequest.count({ where: { id } }))) > 0;
}

describe('el trabajo diario de borrado del registro de usos', () => {
  it('borra lo de más de tres años, deja lo reciente y lo audita', async () => {
    const old = await used(tenant.id);
    await backdate(tenant.id, old, 1200);
    const recent = await used(tenant.id);
    const removed = await purgeExpiredAiRequests({
      database: apiDatabase(),
      clock: { now: () => new Date() },
    });
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(await exists(tenant.id, old)).toBe(false);
    expect(await exists(tenant.id, recent)).toBe(true);
    const audit = await inTenant(tenant.id, (tx) =>
      tx.auditEvent.findFirst({ where: { action: 'ai.request_log.purge' } }),
    );
    expect(audit?.result).toBe('success');
  });
});

describe('retención del registro de usos del asistente', () => {
  it('el trabajo diario no borra usos recientes', async () => {
    const id = await used(tenant.id);
    await purgeExpiredAiRequests({ database: apiDatabase(), clock: { now: () => new Date() } });
    expect(await exists(tenant.id, id)).toBe(true);
  });

  it('borra lo anterior al corte solo en la empresa de la transacción (aislamiento)', async () => {
    const mine = await used(tenant.id);
    const theirs = await used(other.id);
    const future = new Date(Date.now() + 86_400_000);
    const [row] = await inTenant(
      tenant.id,
      (tx) =>
        tx.$queryRaw<
          { removed: number }[]
        >`SELECT ai_purge_requests(${future}::timestamptz) AS removed`,
    );
    expect(row?.removed).toBeGreaterThanOrEqual(1);
    expect(await exists(tenant.id, mine)).toBe(false);
    expect(await exists(other.id, theirs)).toBe(true);
  });

  it('sin empresa en la transacción la función se niega a borrar', async () => {
    await expect(
      database.withoutTenant((tx) => tx.$queryRaw`SELECT ai_purge_requests(now())`),
    ).rejects.toThrow(/requires a tenant/u);
  });

  it('la aplicación no puede borrar el registro por su cuenta (permiso denegado)', async () => {
    const id = await used(tenant.id);
    const app = await connect(integrationDatabase().appUrl);
    try {
      await expect(app.query('DELETE FROM ai_requests WHERE id = $1', [id])).rejects.toThrow(
        /permission denied/u,
      );
    } finally {
      await app.end();
    }
  });
});
