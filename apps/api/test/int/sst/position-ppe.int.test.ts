import {
  mySstSchema,
  positionPpeListResponseSchema,
  ppeStatusListResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays } from '../../../src/modules/core/index.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import {
  created,
  positionOf,
  removeAt,
  sstFixture,
  today,
  type SstStaff,
} from './support/sst-fixture.js';

// EPP por cargo (B51, E7.1, decisiones 59 y 60): SST define los elementos de cada cargo y la
// plataforma dice qué le falta a cada colaborador o qué toca renovar.

const scenario = new AccessScenario('sst epp por cargo');
const MISSING = '01900000-0000-7000-8000-00000000dead';

async function requirement(f: SstStaff, item: string, renewal: number | null): Promise<string> {
  const body = {
    position_id: await positionOf(scenario, f.workerEmployeeId),
    item,
    quantity: 2,
    renewal_months: renewal,
  };
  const response = await scenario.post('/v1/sst/position-ppe', f.sst.session, body);
  expect(response.status).toBe(201);
  return created(response);
}

async function statusOf(f: SstStaff) {
  const path = `/v1/sst/employees/${f.workerEmployeeId}/ppe-status`;
  return ppeStatusListResponseSchema.parse((await scenario.get(path, f.sst.session)).body).data;
}

async function deliver(f: SstStaff, item: string, on: string): Promise<void> {
  const body = { employee_id: f.workerEmployeeId, item, quantity: 2, delivered_on: on };
  const response = await scenario
    .post('/v1/sst/ppe-deliveries', f.sst.session, body)
    .set('Idempotency-Key', uuidv7());
  expect(response.status).toBe(201);
}

it('solo SST define el EPP del cargo, sin repetir elementos ni usar códigos fuera del catálogo', async () => {
  const f = await sstFixture(scenario, 'epp-cargo');
  const position = await positionOf(scenario, f.workerEmployeeId);
  const body = { position_id: position, item: 'GUANTES', quantity: 1, renewal_months: 6 };
  expect((await scenario.post('/v1/sst/position-ppe', f.hr.session, body)).status).toBe(403);
  const id = await requirement(f, 'GUANTES', 6);
  expect((await scenario.post('/v1/sst/position-ppe', f.sst.session, body)).status).toBe(409);
  const unknown = { ...body, item: 'NO_EXISTE' };
  expect((await scenario.post('/v1/sst/position-ppe', f.sst.session, unknown)).status).toBe(422);
  const nowhere = { ...body, item: 'GAFAS', position_id: MISSING };
  expect((await scenario.post('/v1/sst/position-ppe', f.sst.session, nowhere)).status).toBe(422);
  const path = `/v1/sst/position-ppe/${id}`;
  const change = { quantity: 3, renewal_months: 12 };
  expect((await scenario.patch(path, f.sst.session, change, 1)).status).toBe(204);
  expect((await scenario.patch(path, f.sst.session, change, 1)).status).toBe(409);
  expect((await removeAt(scenario, path, f.hr, 2)).status).toBe(403);
  expect((await removeAt(scenario, path, f.sst, 2)).status).toBe(204);
  const list = positionPpeListResponseSchema.parse(
    (await scenario.get('/v1/sst/position-ppe', f.sst.session)).body,
  );
  expect(list.data.map((row) => row.id)).not.toContain(id);
  const actions = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: id }, select: { action: true } }),
  );
  expect(actions.map(({ action }) => action).sort()).toEqual([
    'sst.position_ppe.create',
    'sst.position_ppe.remove',
    'sst.position_ppe.update',
  ]);
});

it('el estado pasa de pendiente a entregado y a por renovar, y la persona lo ve', async () => {
  const f = await sstFixture(scenario, 'epp-estado');
  await requirement(f, 'GUANTES', 6);
  await requirement(f, 'GAFAS', null);
  expect((await statusOf(f)).map(({ item, state }) => [item, state])).toEqual([
    ['GAFAS', 'pending'],
    ['GUANTES', 'pending'],
  ]);
  await deliver(f, 'GAFAS', addDays(today(scenario), -900));
  await deliver(f, 'GUANTES', addDays(today(scenario), -200));
  const status = await statusOf(f);
  expect(status.find(({ item }) => item === 'GAFAS')).toMatchObject({ state: 'delivered' });
  expect(status.find(({ item }) => item === 'GUANTES')).toMatchObject({ state: 'renew' });
  await deliver(f, 'GUANTES', today(scenario));
  const renewed = (await statusOf(f)).find(({ item }) => item === 'GUANTES');
  expect(renewed).toMatchObject({ state: 'delivered', last_delivered_on: today(scenario) });
  const mine = mySstSchema.parse((await scenario.get('/v1/sst/me', f.worker.session)).body);
  expect(mine.position_ppe.map(({ item, state }) => [item, state])).toEqual([
    ['GAFAS', 'delivered'],
    ['GUANTES', 'delivered'],
  ]);
});

it('el EPP del cargo y el estado de otra empresa no se ven ni se consultan', async () => {
  const f = await sstFixture(scenario, 'epp-aislado');
  const id = await requirement(f, 'CHALECO', 12);
  const stranger = await scenario.person('epp-ajeno', ['SST'], {
    tenantId: scenario.otherTenant.id,
  });
  const list = positionPpeListResponseSchema.parse(
    (await scenario.get('/v1/sst/position-ppe', stranger.session)).body,
  );
  expect(list.data.map((row) => row.id)).not.toContain(id);
  const path = `/v1/sst/employees/${f.workerEmployeeId}/ppe-status`;
  expect((await scenario.get(path, stranger.session)).status).toBe(404);
  expect((await scenario.get(path, f.worker.session)).status).toBe(403);
  expect(
    (
      await scenario.patch(
        `/v1/sst/position-ppe/${id}`,
        stranger.session,
        { quantity: 1, renewal_months: null },
        1,
      )
    ).status,
  ).toBe(404);
});
