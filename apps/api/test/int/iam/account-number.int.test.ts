import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { DatabaseService } from '../../../src/platform/database/database.service.js';
import {
  createDatabaseService,
  createTenant,
  newTestTenant,
  type TestTenant,
} from '../support/integration-database.js';
import {
  ManualClock,
  createIamTestApp,
  createUser,
  profileOf,
  signIn,
  uniqueEmail,
} from './support/iam-fixtures.js';

// Número de cuenta por empresa (B49, E2): U-0001 internos y C-0001 portal, en serie propia de
// cada empresa, sin repetidos aunque dos altas ocurran a la vez, sin gastar números de altas que
// se revierten y sin cambios después. Datos ficticios.

const clock = new ManualClock();
let database: DatabaseService;
let app: NestExpressApplication;

beforeAll(async () => {
  database = createDatabaseService();
  app = await createIamTestApp(clock);
});

afterAll(async () => {
  await app.close();
  await database.onModuleDestroy();
});

async function freshTenant(label: string): Promise<TestTenant> {
  const tenant = newTestTenant(label);
  await createTenant(database, tenant);
  return tenant;
}

function scope(tenant: TestTenant) {
  return { tenantId: tenant.id, userId: null };
}

async function numberOf(tenant: TestTenant, userId: string): Promise<string | null> {
  const user = await database.withTenant(scope(tenant), (tx) =>
    tx.user.findUniqueOrThrow({ where: { id: userId } }),
  );
  return user.accountNumber;
}

async function newUser(tenant: TestTenant, kind: 'internal' | 'portal' = 'internal') {
  const id = await createUser(database, {
    tenantId: tenant.id,
    email: uniqueEmail(`numero-${kind}`),
    kind,
  });
  return numberOf(tenant, id);
}

describe('serie de cada empresa', () => {
  it('cada empresa empieza en U-0001 y C-0001 y sigue en orden', async () => {
    const first = await freshTenant('numeros A');
    const second = await freshTenant('numeros B');
    expect(await newUser(first)).toBe('U-0001');
    expect(await newUser(first)).toBe('U-0002');
    expect(await newUser(first, 'portal')).toBe('C-0001');
    expect(await newUser(second)).toBe('U-0001');
    expect(await newUser(second, 'portal')).toBe('C-0001');
  });

  it('dos altas al mismo tiempo reciben números distintos y seguidos', async () => {
    const tenant = await freshTenant('numeros simultaneos');
    const numbers = await Promise.all([1, 2, 3, 4, 5].map(() => newUser(tenant)));
    expect([...numbers].sort()).toEqual(['U-0001', 'U-0002', 'U-0003', 'U-0004', 'U-0005']);
  });

  it('un alta que se revierte no gasta su número', async () => {
    const tenant = await freshTenant('numeros revertidos');
    const reverted = database.withTenant(scope(tenant), async (tx) => {
      await tx.user.create({
        data: { tenantId: tenant.id, email: uniqueEmail('revertida'), kind: 'internal' },
      });
      throw new Error('El alta se cancela');
    });
    await expect(reverted).rejects.toThrow('El alta se cancela');
    expect(await newUser(tenant)).toBe('U-0001');
  });
});

describe('número fijo', () => {
  it('no se puede cambiar y la cuenta retirada lo conserva sin que se reutilice', async () => {
    const tenant = await freshTenant('numeros fijos');
    const id = await createUser(database, { tenantId: tenant.id, email: uniqueEmail('fija') });
    const change = database.withTenant(scope(tenant), (tx) =>
      tx.user.update({ where: { id }, data: { accountNumber: 'U-0099' } }),
    );
    await expect(change).rejects.toThrow();
    await database.withTenant(scope(tenant), (tx) =>
      tx.user.update({ where: { id }, data: { deletedAt: new Date(), status: 'inactive' } }),
    );
    expect(await numberOf(tenant, id)).toBe('U-0001');
    expect(await newUser(tenant)).toBe('U-0002');
  });

  it('las cuentas de servicio no llevan número', async () => {
    const tenant = await freshTenant('numeros servicio');
    const service = await database.withTenant(scope(tenant), (tx) =>
      tx.user.create({
        data: { tenantId: tenant.id, email: uniqueEmail('servicio'), kind: 'service' },
      }),
    );
    expect(service.accountNumber).toBeNull();
  });
});

describe('dónde se ve', () => {
  it('el perfil propio muestra el número de la cuenta', async () => {
    const tenant = await freshTenant('numeros perfil');
    const email = uniqueEmail('perfil-numero');
    await createUser(database, { tenantId: tenant.id, email });
    const { cookie } = await signIn(app, email);
    expect((await profileOf(app, cookie))?.account_number).toBe('U-0001');
  });
});
