import { userDetailResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { keepOnePlatformAdmin } from '../../../src/modules/iam/application/account-status-records.js';
import { revokeEmployeeAccess } from '../../../src/modules/iam/application/offboarding-access.js';
import { AccessScenario, type Person } from './support/access-scenario.js';
import {
  accountEmailJobs,
  auditActions,
  errorCode,
  profileOf,
  signInWithPassword,
} from './support/iam-fixtures.js';
import { expectLinksExpired, storeLinks } from './support/link-fixtures.js';

// B51, E2: Administración inactiva y reactiva cuentas internas desde Usuarios. Reactivar conserva
// identificador, número y correo, y devuelve la cuenta invitada, sin contraseña, sin segundo
// factor y sin roles (decisiones 2 y 6). Datos ficticios.

const scenario = new AccessScenario('estados de cuenta');

const REASON = { reason: 'Terminó el contrato de prestación de servicios' };

function act(person: Person, userId: string, action: 'deactivate' | 'reactivate', body = REASON) {
  return scenario.post(`/v1/users/${userId}/actions/${action}`, person.session, body);
}

async function stored(userId: string) {
  return scenario.inTenant(async (tx) => ({
    user: await tx.user.findUniqueOrThrow({ where: { id: userId } }),
    roles: await tx.userRole.count({ where: { userId, revokedAt: null } }),
    factors: await tx.mfaFactor.count({ where: { userId, confirmedAt: { not: null } } }),
  }));
}

/** Misma cuenta, invitada, sin contraseña, sin segundo factor y sin roles, con su invitación. */
async function expectInvitedAgain(before: Awaited<ReturnType<typeof stored>>, viewer: Person) {
  const userId = before.user.id;
  const after = await stored(userId);
  expect(after.user).toMatchObject({
    id: userId,
    accountNumber: before.user.accountNumber,
    email: before.user.email,
    status: 'invited',
    passwordHash: null,
  });
  expect(after.roles).toBe(0);
  expect(after.factors).toBe(0);
  expect(await accountEmailJobs(userId, 'invitation')).toHaveLength(1);
  const shown = userDetailResponseSchema.parse(
    (await scenario.get(`/v1/users/${userId}`, viewer.session)).body,
  );
  expect(shown.roles).toEqual([]);
}

it('inactivar cierra sus sesiones e impide entrar; reactivar la devuelve invitada y sin roles', async () => {
  const admin = await scenario.person('inactiva', ['ADMIN_PLATAFORMA']);
  const target = await scenario.person('contratista', ['COMERCIAL', 'COLABORADOR']);
  const before = await stored(target.id);
  expect(before.factors).toBe(1);

  expect((await act(admin, target.id, 'deactivate')).status).toBe(204);
  expect(await profileOf(scenario.app, target.session.cookie)).toBeNull();
  await expect(signInWithPassword(scenario.app, target.email)).rejects.toThrow(/401/);
  expect(errorCode(await act(admin, target.id, 'deactivate'))).toBe('USER_STATE_INVALID');

  const fresh = await scenario.refresh(admin);
  expect((await act(fresh, target.id, 'reactivate')).status).toBe(204);
  await expectInvitedAgain(before, fresh);

  const actions = await auditActions(scenario.db, scenario.tenant.id, target.id);
  expect(actions).toEqual(
    expect.arrayContaining([
      'iam.user.deactivate:success',
      'iam.user.reactivate:success',
      'iam.role.revoke:success',
    ]),
  );
  const alerts = await scenario.inTenant((tx) =>
    tx.securityEvent.findMany({ where: { userId: target.id }, select: { type: true } }),
  );
  expect(alerts.map(({ type }) => type)).toEqual(
    expect.arrayContaining(['iam.account.deactivated_by_admin', 'iam.account.reactivated']),
  );
});

it('el motivo queda en la auditoría y es obligatorio', async () => {
  const admin = await scenario.person('motivo', ['ADMIN_PLATAFORMA']);
  const target = await scenario.newUser('motivo-cuenta');
  expect((await act(admin, target.id, 'deactivate', { reason: 'corto' })).status).toBe(422);
  expect((await act(admin, target.id, 'deactivate')).status).toBe(204);
  const event = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({
      where: { entityId: target.id, action: 'iam.user.deactivate' },
    }),
  );
  expect(event.changes).toMatchObject({ reason: REASON.reason });
});

it('no se inactiva la propia cuenta, ni con ficha activa, ni una del portal', async () => {
  const admin = await scenario.person('reglas', ['ADMIN_PLATAFORMA']);
  expect(errorCode(await act(admin, admin.id, 'deactivate'))).toBe('SELF_ACTION_NOT_ALLOWED');
  const managed = await scenario.newUser('con-ficha');
  await scenario.inTenant((tx) =>
    tx.user.update({ where: { id: managed.id }, data: { positionManaged: true } }),
  );
  const refused = await act(admin, managed.id, 'deactivate');
  expect(errorCode(refused)).toBe('USER_STATE_INVALID');
  expect(refused.text).toContain('Talento Humano');
  const portal = await scenario.newUser('portal', { kind: 'portal' });
  expect(errorCode(await act(admin, portal.id, 'deactivate'))).toBe('USER_STATE_INVALID');
  const active = await scenario.newUser('activa');
  expect(errorCode(await act(admin, active.id, 'reactivate'))).toBe('USER_STATE_INVALID');
});

it('siempre queda una cuenta que administra la plataforma', async () => {
  const last = await scenario.person('ultima-admin', ['ADMIN_PLATAFORMA']);
  const at = scenario.clock.now();
  const attempt = scenario.inTenant(async (tx) => {
    const role = await tx.role.findFirstOrThrow({ where: { code: 'ADMIN_PLATAFORMA' } });
    await tx.userRole.updateMany({
      where: { roleId: role.id, userId: { not: last.id }, revokedAt: null },
      data: { revokedAt: at },
    });
    const user = await tx.user.findUniqueOrThrow({ where: { id: last.id } });
    await keepOnePlatformAdmin(tx, user, at);
  });
  await expect(attempt).rejects.toThrow(/última cuenta que administra la plataforma/);
});

it('sin el permiso no inactiva ni reactiva; otra empresa no ve la cuenta', async () => {
  const director = await scenario.person('sin-permiso', ['DIRECCION']);
  const admin = await scenario.person('admin-permisos', ['ADMIN_PLATAFORMA']);
  const target = await scenario.newUser('protegida');
  expect((await act(director, target.id, 'deactivate')).status).toBe(403);
  expect((await act(admin, target.id, 'deactivate')).status).toBe(204);
  expect((await act(director, target.id, 'reactivate')).status).toBe(403);

  const foreign = await scenario.person('admin-ajena', ['ADMIN_PLATAFORMA'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await act(foreign, target.id, 'reactivate')).status).toBe(404);
  expect((await act(foreign, admin.id, 'deactivate')).status).toBe(404);
  expect((await stored(target.id)).user.status).toBe('inactive');
});

it('inactivar vence los enlaces pendientes de la cuenta (hallazgo T2)', async () => {
  const admin = await scenario.person('enlaces', ['ADMIN_PLATAFORMA']);
  const target = await scenario.newUser('enlaces-cuenta');
  const owner = { tenantId: scenario.tenant.id, userId: target.id };
  const links = await storeLinks((work) => scenario.inTenant(work), owner, scenario.clock.now());
  expect((await act(admin, target.id, 'deactivate')).status).toBe(204);
  await expectLinksExpired((work) => scenario.inTenant(work), links, scenario.clock.now());
  const event = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({
      where: { entityId: target.id, action: 'iam.user.deactivate' },
    }),
  );
  expect(event.changes).toMatchObject({ links_expired: 2 });
});

it('el retiro desde Talento Humano también vence los enlaces pendientes (hallazgo T2)', async () => {
  const target = await scenario.newUser('enlaces-retiro');
  const owner = { tenantId: scenario.tenant.id, userId: target.id };
  const at = scenario.clock.now();
  const links = await storeLinks((work) => scenario.inTenant(work), owner, at);
  await scenario.inTenant((tx) => revokeEmployeeAccess(tx, { ...owner, actorId: null, at }));
  await expectLinksExpired((work) => scenario.inTenant(work), links, at);
  const event = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({ where: { entityId: target.id, action: 'iam.user.offboard' } }),
  );
  expect(event.changes).toMatchObject({ links_expired: 2 });
});
