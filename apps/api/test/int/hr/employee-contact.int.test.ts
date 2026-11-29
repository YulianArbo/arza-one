import { myEmployeeContactSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { putVersioned } from '../fin/support/ledger-steps.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { staffFixture } from './support/people-fixture.js';

const scenario = new AccessScenario('contacto del colaborador');
const path = '/v1/hr/me/contact';

it('guarda y cifra el contacto propio, rechaza versiones viejas y no copia valores a auditoría', async () => {
  const { worker, peer, hr, workerEmployeeId } = await staffFixture(scenario, 'contacto');
  const read = await scenario.get(path, worker.session);
  expect(read.status, read.text).toBe(200);
  const { version, contact } = myEmployeeContactSchema.parse(read.body);
  const input = {
    ...contact,
    personal_email: 'colaboradora@prueba.test',
    address: 'Dirección ficticia de prueba',
    emergency_contact: { name: 'Contacto ficticio', phone: '+57 300 000 0000' },
    relatives: [{ name: 'Familiar ficticio', relationship: 'Hermana' }],
  };
  const saved = await putVersioned(scenario, path, worker, input, version);
  expect(saved.status, saved.text).toBe(204);
  const updated = await scenario.get(path, worker.session);
  expect(updated.body).toEqual({ version: version + 1, contact: input });
  expect((await putVersioned(scenario, path, worker, input, version)).status).toBe(409);
  expect((await scenario.get(path, peer.session)).body).toMatchObject({ contact });
  expect((await scenario.get(path, hr.session)).status).toBe(404);
  const { employee, event } = await scenario.inTenant(async (tx) => ({
    employee: await tx.hrEmployee.findUniqueOrThrow({ where: { id: workerEmployeeId } }),
    event: await tx.auditEvent.findFirstOrThrow({
      where: { entityId: workerEmployeeId, action: 'hr.employee.contact.update' },
    }),
  }));
  expect(employee.personalContact).toMatch(/^v1\./u);
  expect(employee.personalContact).not.toContain(input.address);
  expect(event.changes).toEqual({ personal_contact_updated: true });
});
