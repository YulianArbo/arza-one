import { createdResponseSchema, personalDataReportSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { RequestScenario, REQUESTS } from '../privacy/support/request-scenario.js';
import { staffFixture } from './support/people-fixture.js';
import { publishedTraining, openMaterial } from './support/internal-training-fixture.js';
import { courseFor, enroll, idOf, ME, publishedActivity } from './support/wellbeing-fixture.js';

// Un colaborador pide sus datos (B42, B53): la entrega trae sus cursos y sus actividades.

const scenario = new RequestScenario('titular de bienestar');

it('la entrega resume los cursos y las actividades de la persona', async () => {
  const staff = await staffFixture(scenario, 'bienestar-titular');
  await idOf(enroll(scenario, staff.worker, await courseFor(scenario, staff)));
  const { activityId } = await publishedActivity(scenario, staff, 5);
  await scenario
    .post(`${ME}/activities/${activityId}/actions/join`, staff.worker.session)
    .expect(204);
  const training = await publishedTraining(scenario, staff.boss);
  await openMaterial(scenario, staff.worker, training).expect(200);
  const dpo = await scenario.officer();
  const partyId = await scenario.holder();
  await scenario.inTenant((tx) =>
    tx.hrEmployee.update({ where: { id: staff.workerEmployeeId }, data: { partyId } }),
  );

  const requestId = await scenario.verified(dpo, partyId);
  const path = `/v1/parties/${partyId}/personal-data/export`;
  const made = await scenario.post(path, dpo.session, { request_id: requestId });
  const exportId = createdResponseSchema.parse(made.body).id;
  const data = await scenario.get(`${REQUESTS}/${requestId}/exports/${exportId}/data`, dpo.session);
  const section = personalDataReportSchema
    .parse(data.body)
    .sections.find(({ key }) => key === 'hr');
  const record = section?.records.find(({ title }) => title === 'Bienestar y formación');
  expect(record?.fields).toEqual([
    { label: 'Cursos', value: 'Curso de prueba: Solicitada' },
    { label: 'Actividades', value: 'Caminata de prueba' },
    { label: 'Capacitaciones internas', value: 'Capacitación de prueba' },
  ]);
});
