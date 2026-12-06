import { linkableAccountListResponseSchema, registerEmployeeResponseSchema } from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { bogotaToday, fromCalendarDate } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { accountEmailJobs } from '../iam/support/iam-fixtures.js';
import { staffFixture } from './support/people-fixture.js';
import {
  newPosition,
  registerEmployee,
  registrationBody as bodyFor,
} from './support/position-fixture.js';

// B51, E2, decisión 4: quien vuelve a la empresa recupera su misma cuenta inactiva. Talento Humano
// la elige o usa su correo; la cuenta vuelve invitada y sin roles. Datos ficticios.

const scenario = new AccessScenario('reingreso del colaborador');

async function hrPerson(label: string): Promise<Person> {
  await staffFixture(scenario, `${label}-base`);
  return scenario.person(`${label}-th`, ['TALENTO_HUMANO', 'COLABORADOR']);
}

/** Cuenta interna que quedó inactiva al retiro, con roles que nadie le quitó. */
async function retiredAccount(label: string): Promise<Person> {
  const person = await scenario.person(label, ['COMERCIAL', 'COLABORADOR']);
  await scenario.inTenant((tx) =>
    tx.user.update({ where: { id: person.id }, data: { status: 'inactive' } }),
  );
  return person;
}

async function account(userId: string) {
  return scenario.inTenant(async (tx) => ({
    user: await tx.user.findUniqueOrThrow({ where: { id: userId } }),
    roles: await tx.userRole.count({ where: { userId, revokedAt: null } }),
    reactivations: await tx.auditEvent.count({
      where: { entityId: userId, action: 'iam.user.reactivate' },
    }),
  }));
}

it('al vincular la cuenta inactiva, vuelve invitada, sin roles y con su número', async () => {
  const hr = await hrPerson('vincula');
  const former = await retiredAccount('vuelve-vinculada');
  const before = await account(former.id);
  const listed = linkableAccountListResponseSchema.parse(
    (await scenario.get('/v1/hr/linkable-accounts', hr.session)).body,
  );
  expect(listed.data.find(({ id }) => id === former.id)).toMatchObject({ inactive: true });

  const positionId = await newPosition(scenario, 'Ejecutiva comercial');
  const body = await bodyFor(scenario, positionId, { mode: 'link', user_id: former.id });
  const created = await registerEmployee(scenario, hr, body);
  expect(created.status, created.text).toBe(201);
  expect(registerEmployeeResponseSchema.parse(created.body)).toMatchObject({
    user_id: former.id,
    invited: true,
  });
  const after = await account(former.id);
  expect(after.user).toMatchObject({
    status: 'invited',
    accountNumber: before.user.accountNumber,
    email: former.email,
    passwordHash: null,
    positionManaged: true,
  });
  expect(after.roles).toBe(0);
  expect(after.reactivations).toBe(1);
  expect(await accountEmailJobs(former.id, 'invitation')).toHaveLength(1);
});

it('al invitar con el correo de la cuenta inactiva, recupera la misma cuenta', async () => {
  const hr = await hrPerson('invita');
  const former = await retiredAccount('vuelve-invitada');
  const positionId = await newPosition(scenario, 'Analista de soporte');
  const invite = { mode: 'invite', work_email: former.email };
  const created = await registerEmployee(scenario, hr, await bodyFor(scenario, positionId, invite));
  expect(created.status, created.text).toBe(201);
  const result = registerEmployeeResponseSchema.parse(created.body);
  expect(result).toMatchObject({ user_id: former.id, invited: true });
  expect(await account(former.id)).toMatchObject({ roles: 0, reactivations: 1 });
});

it('si la persona tiene una cuenta inactiva con otro correo, pide usar ese correo', async () => {
  const hr = await hrPerson('otro-correo');
  const positionId = await newPosition(scenario, 'Auxiliar contable');
  const first = await bodyFor(scenario, positionId, {
    mode: 'invite',
    work_email: `${uuidv7()}@arza.test`,
  });
  const created = await registerEmployee(scenario, hr, first);
  expect(created.status, created.text).toBe(201);
  const { id, user_id: userId } = registerEmployeeResponseSchema.parse(created.body);
  await scenario.inTenant(async (tx) => {
    const ended = fromCalendarDate(bogotaToday(scenario.clock.now()));
    await tx.hrEmployee.update({
      where: { id },
      data: { status: 'terminated', terminationDate: ended },
    });
    await tx.user.update({
      where: { id: userId },
      data: { status: 'inactive', positionManaged: false },
    });
  });
  const again = { ...first, account: { mode: 'invite', work_email: `${uuidv7()}@arza.test` } };
  const refused = await registerEmployee(scenario, hr, again);
  expect(refused.status, refused.text).toBe(409);
  expect(refused.text).toContain('cuenta inactiva');
});
