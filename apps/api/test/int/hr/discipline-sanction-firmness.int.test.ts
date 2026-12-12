import { expect, it } from 'vitest';

import { AccessScenario } from '../iam/support/access-scenario.js';
import {
  decidedCase,
  heardCase,
  REASONING,
  step,
  versionOf,
} from './support/discipline-fixture.js';
import { availableFile, staffFixture, weekdayAfter } from './support/people-fixture.js';

// Empresa de prueba separada: este recorrido crea varios actores y no comparte su cupo.
const s = new AccessScenario('firmeza de la sanción disciplinaria');
const REASONS = 'El jefe me autorizó la salida por correo; solicito que se revise la prueba.';

it('una sanción todavía impugnable o pendiente no habilita suspensiones de más de ocho días', async () => {
  const staff = await staffFixture(s, 'firmeza');
  const director = await s.person('firmeza-dir', ['DIRECCION']);
  const warning = await decidedCase(s, staff, staff.hr, { decision: 'warning' });
  const record = await availableFile(s, staff.hr);
  const next = await heardCase(s, staff, record);
  const longSuspension = {
    decision: 'suspension',
    suspension_days: 9,
    suspension_starts_on: weekdayAfter(s, 14),
    proven_fault_ids: [next.faultId],
    reasoning: REASONING,
  };
  const decide = () => step(s, staff.hr, next.id, 'decide', longSuspension);
  const notFirm = await decide();
  expect(notFirm.status).toBe(422);
  expect(notFirm.text).toContain('no puede pasar de 8 días');
  const filed = await s.post(
    `/v1/hr/me/disciplinary-cases/${warning.id}/actions/appeal`,
    staff.worker.session,
    { reasons: REASONS },
  );
  expect(filed.status, filed.text).toBe(204);
  expect((await decide()).status).toBe(422);
  const version = await versionOf(s, warning.id);
  const review = await s
    .post(`/v1/hr/disciplinary-appeals/${warning.id}/actions/resolve`, director.session, {
      outcome: 'confirmed',
      reasoning:
        'La prueba se examinó y se mantiene el llamado de atención por los hechos probados.',
    })
    .set('If-Match', String(version));
  expect(review.status, review.text).toBe(204);
  const firm = await decide();
  expect(firm.status, firm.text).toBe(204);
});
