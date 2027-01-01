import {
  createdResponseSchema,
  erasureResultSchema,
  personalDataReportSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { RequestScenario, REQUESTS } from '../privacy/support/request-scenario.js';
import { breakOf, ensureProgram, record, toBusinessDay } from './support/break-fixture.js';
import { put, sstFixture } from './support/sst-fixture.js';

// Un colaborador pide sus datos o su supresión (B42, B53): la entrega resume sus pausas activas sin
// decir qué prefiere evitar; la supresión borra ese ajuste y conserva el registro del SG-SST.

const scenario = new RequestScenario('titular de pausas activas');

it('la entrega resume las pausas y la supresión borra lo que prefiere evitar', async () => {
  await toBusinessDay(scenario, 9);
  const f = await sstFixture(scenario, 'pausa-titular');
  await ensureProgram(scenario, f);
  const pause = breakOf(await record(scenario, f.worker));
  const asked = { avoid: ['DE_PIE'] };
  await put(scenario, '/v1/sst/me/breaks/adjustment', f.worker, asked).expect(204);
  const dpo = await scenario.officer();
  const partyId = await scenario.holder();
  await scenario.inTenant((tx) =>
    tx.hrEmployee.update({ where: { id: f.workerEmployeeId }, data: { partyId } }),
  );

  const exportRequest = await scenario.verified(dpo, partyId);
  const base = `/v1/parties/${partyId}/personal-data`;
  const body = { request_id: exportRequest };
  const made = await scenario.post(`${base}/export`, dpo.session, body);
  const exportId = createdResponseSchema.parse(made.body).id;
  const path = `${REQUESTS}/${exportRequest}/exports/${exportId}/data`;
  const data = await scenario.get(path, dpo.session);
  const section = personalDataReportSchema
    .parse(data.body)
    .sections.find(({ key }) => key === 'sst');
  expect(section?.records[0]?.fields).toContainEqual({ label: 'Pausas registradas', value: '1' });
  expect(data.text).not.toContain('DE_PIE');

  const requestId = await scenario.verified(dpo, partyId, { right: 'erase' });
  const response = await scenario
    .post(`${base}/erase`, dpo.session, { request_id: requestId })
    .set('Idempotency-Key', uuidv7());
  const erased = erasureResultSchema.parse(response.body).sections.find(({ key }) => key === 'sst');
  expect(erased?.outcome).toBe('blocked');
  const kept = await scenario.inTenant((tx) =>
    tx.sstBreak.findUniqueOrThrow({ where: { id: pause.id } }),
  );
  expect(kept.status).toBe('done');
  const adjustment = await scenario.inTenant((tx) =>
    tx.sstBreakAdjustment.findFirstOrThrow({ where: { employeeId: f.workerEmployeeId } }),
  );
  expect(adjustment.avoidEncrypted).toBeNull();
});
