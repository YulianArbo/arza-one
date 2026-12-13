import { hrCreatedResponseSchema } from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday } from '../../../src/modules/core/index.js';
import { runHrDailyWork } from '../../../src/modules/hr/index.js';
import { revokeEmployeeAccess } from '../../../src/modules/iam/index.js';
import { AccessScenario, giveRole, type Person } from '../iam/support/access-scenario.js';
import { staffFixture, type Staff } from './support/people-fixture.js';

// Hallazgo T1 de la revisión de seguridad del 13/12/2026: el retiro desactiva la cuenta vinculada a
// la ficha, así que no debe poder dejar a la empresa sin ninguna cuenta que administre la
// plataforma. Ni al registrar el retiro, ni en el trabajo diario, ni en la desactivación misma.
// Datos ficticios.

const scenario = new AccessScenario('retiro de la última cuenta administradora');

const LAST_ADMIN = /última (cuenta )?que administra la plataforma/;

function start(person: Person, staff: Staff, days: number) {
  return scenario
    .post('/v1/hr/offboardings', person.session, {
      employee_id: staff.workerEmployeeId,
      reason: 'resignation',
      last_day: addDays(bogotaToday(scenario.clock.now()), days),
    })
    .set('Idempotency-Key', uuidv7());
}

function adminRole(userId: string) {
  const target = { tenantId: scenario.tenant.id, userId };
  return giveRole(scenario.db, target, 'ADMIN_PLATAFORMA', { from: scenario.clock.now() });
}

/** Retira el rol de administrador de la plataforma a todas las cuentas de la empresa menos una. */
async function revokeOtherAdmins(keep: string): Promise<void> {
  const at = scenario.clock.now();
  await scenario.inTenant(async (tx) => {
    const role = await tx.role.findFirstOrThrow({ where: { code: 'ADMIN_PLATAFORMA' } });
    await tx.userRole.updateMany({
      where: { roleId: role.id, userId: { not: keep }, revokedAt: null },
      data: { revokedAt: at },
    });
  });
}

async function workerState(staff: Staff) {
  return scenario.inTenant(async (tx) => ({
    status: (await tx.user.findUniqueOrThrow({ where: { id: staff.worker.id } })).status,
    offboarding: await tx.hrOffboarding.findFirst({
      where: { employeeId: staff.workerEmployeeId, status: { not: 'cancelled' } },
    }),
  }));
}

function runDailyWorkDaysLater(days: number) {
  const later = new Date(scenario.clock.now().getTime() + days * 24 * 60 * 60 * 1000);
  return runHrDailyWork({ database: scenario.db, clock: { now: () => later } });
}

it('no registra el retiro de la última cuenta que administra la plataforma', async () => {
  const staff = await staffFixture(scenario, 'ultima-admin');
  await adminRole(staff.worker.id);
  await revokeOtherAdmins(staff.worker.id);
  // La administradora de otra empresa no cuenta.
  await scenario.person('admin-otra-empresa', ['ADMIN_PLATAFORMA'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await start(staff.boss, staff, -1)).status).toBe(403);
  for (const days of [-1, 5]) {
    const refused = await start(staff.hr, staff, days);
    expect(refused.status, refused.text).toBe(409);
    expect(refused.text).toMatch(LAST_ADMIN);
  }
  const refusedState = await workerState(staff);
  expect(refusedState.status).not.toBe('inactive');
  expect(refusedState.offboarding).toBeNull();

  await scenario.person('segunda-admin', ['ADMIN_PLATAFORMA']);
  const created = await start(staff.hr, staff, -1);
  expect(created.status, created.text).toBe(201);
  expect((await workerState(staff)).status).toBe('inactive');
});

it('el trabajo diario no retira a la última cuenta administradora y avisa', async () => {
  const staff = await staffFixture(scenario, 'admin-diario');
  await adminRole(staff.worker.id);
  const backup = await scenario.person('admin-respaldo', ['ADMIN_PLATAFORMA']);
  const created = await start(staff.hr, staff, 2);
  expect(created.status, created.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(created.body);

  await revokeOtherAdmins(staff.worker.id);
  await runDailyWorkDaysLater(4);
  const kept = await workerState(staff);
  expect(kept.status).not.toBe('inactive');
  expect(kept.offboarding?.id).toBe(id);
  expect(kept.offboarding?.accountDeactivatedAt).toBeNull();
  const alerts = await scenario.inTenant((tx) =>
    tx.securityEvent.count({
      where: { userId: staff.worker.id, type: 'iam.account.last_admin_kept' },
    }),
  );
  expect(alerts).toBeGreaterThan(0);

  await adminRole(backup.id);
  await runDailyWorkDaysLater(5);
  const closed = await workerState(staff);
  expect(closed.status).toBe('inactive');
  expect(closed.offboarding?.accountDeactivatedAt).not.toBeNull();
});

it('la desactivación por retiro tampoco deja a la empresa sin administrador', async () => {
  const last = await scenario.person('admin-directa', ['ADMIN_PLATAFORMA']);
  await revokeOtherAdmins(last.id);
  const attempt = scenario.inTenant((tx) =>
    revokeEmployeeAccess(tx, {
      tenantId: scenario.tenant.id,
      userId: last.id,
      actorId: null,
      at: scenario.clock.now(),
    }),
  );
  await expect(attempt).rejects.toThrow(LAST_ADMIN);
  const user = await scenario.inTenant((tx) =>
    tx.user.findUniqueOrThrow({ where: { id: last.id } }),
  );
  expect(user.status).not.toBe('inactive');
});
