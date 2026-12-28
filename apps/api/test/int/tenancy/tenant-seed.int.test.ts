import { describe, expect, it } from 'vitest';

import { systemClock } from '../../../src/platform/clock/clock.js';
import { OPERATOR_TENANT_ID } from '../../../src/platform/database/operator-tenant.js';
import {
  seedTenantBasics,
  tenantsToSeed,
} from '../../../src/platform/database/seed/tenant-seed.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { tenantScope } from '../iam/support/iam-fixtures.js';
import { createTenant, newTestTenant } from '../support/integration-database.js';
import { operator } from './support/tenancy-fixture.js';

// Lo nuevo de cada versión llega a todas las empresas sin deshacer lo que cada una cambió.

const s = new AccessScenario('carga de versiones');

const BANK = { code: 'BANCOLOMBIA', catalog: { key: 'banks' } };
const PERMISSION = {
  role: { code: 'CONTADOR' },
  permission: { code: 'finance.tax_parameter.approve' },
};

describe('carga de una versión nueva', () => {
  it('alcanza a todas las empresas y empieza por la operadora', async () => {
    await operator(s);
    const other = newTestTenant('carga de versiones B');
    await createTenant(s.db, other);
    const ids = await tenantsToSeed(s.db);
    expect(ids[0]).toBe(OPERATOR_TENANT_ID);
    expect(ids).toEqual(expect.arrayContaining([s.tenant.id, other.id]));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('agrega lo que falta y respeta lo que la empresa cambió', async () => {
    const inTenant = tenantScope(s.db, s.tenant.id);
    const seed = () => seedTenantBasics(s.db, [s.tenant.id], systemClock);
    await seed();
    await inTenant(async (tx) => {
      const edited = { label: 'Nuestro banco', isActive: false };
      await tx.catalogItem.updateMany({ where: BANK, data: edited });
      await tx.rolePermission.updateMany({ where: PERMISSION, data: { deletedAt: new Date() } });
    });
    const items = () => inTenant((tx) => tx.catalogItem.count());
    const before = await items();
    await seed();
    const bank = await inTenant((tx) => tx.catalogItem.findFirstOrThrow({ where: BANK }));
    expect(bank).toMatchObject({ label: 'Nuestro banco', isActive: false });
    expect(await items()).toBe(before);
    const grant = await inTenant((tx) => tx.rolePermission.findFirstOrThrow({ where: PERMISSION }));
    expect(grant.deletedAt).toBeNull();
  });
});
