import { employeeChangeListSchema, hrCreatedResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { AccessScenario } from '../iam/support/access-scenario.js';
import { staffFixture } from './support/people-fixture.js';

const scenario = new AccessScenario('cambios de expediente');
const path = '/v1/hr/me/change-requests';

it('limita la lectura y resolución, y conserva historial sin cambiar el cargo al radicar', async () => {
  const { worker, peer, hr, workerEmployeeId } = await staffFixture(scenario, 'cambios');
  const before = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: workerEmployeeId } }),
  );
  const input = { field: 'position', reason: 'Solicito revisar el cargo que aparece en mi ficha.' };
  const filed = await scenario.post(path, worker.session, input);
  expect(filed.status, filed.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(filed.body);
  expect((await scenario.post(path, worker.session, input)).status).toBe(409);
  expect((await scenario.get(path, peer.session)).body).toEqual({ data: [] });
  const hrPath = `/v1/hr/employees/${workerEmployeeId}/change-requests`;
  expect((await scenario.get(hrPath, peer.session)).status).toBe(403);
  const outsider = await scenario.person('rrhh-otra-empresa', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await scenario.get(hrPath, outsider.session)).status).toBe(404);
  const row = await scenario.inTenant((tx) =>
    tx.hrEmployeeChange.findUniqueOrThrow({ where: { id } }),
  );
  expect(row.reason).not.toContain(input.reason);
  const decided = await scenario
    .post(`${hrPath}/${id}/actions/decide`, hr.session, {
      decision: 'rejected',
      response: 'El cargo actual coincide con el contrato.',
    })
    .set('If-Match', '"1"');
  expect(decided.status, decided.text).toBe(204);
  const own = employeeChangeListSchema.parse((await scenario.get(path, worker.session)).body);
  expect(own.data[0]).toMatchObject({ id, status: 'rejected' });
  const after = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: workerEmployeeId } }),
  );
  expect(after.positionId).toBe(before.positionId);
});
