import { disciplinaryFaultListResponseSchema, hrCreatedResponseSchema } from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday, fromCalendarDate } from '../../../src/modules/core/index.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import {
  citation,
  citedCase,
  fault,
  heardCase,
  openCase,
  REASONING,
  settleDecision,
  step,
} from './support/discipline-fixture.js';
import { availableFile, staffFixture, weekdayAfter } from './support/people-fixture.js';

// Reglas legales del proceso disciplinario (B51, E6.1): el catálogo de faltas del reglamento, el
// término mínimo de defensa del art. 115 del CST, la sanción prevista en el reglamento (art. 114) y
// el límite de la suspensión (art. 112).

const scenario = new AccessScenario('reglas del proceso disciplinario');

const body = {
  article: 'Artículo 60, numeral 2',
  description: 'Ausentarse del puesto sin permiso del jefe inmediato.',
  severity: 'serious',
  sanctions: ['suspension', 'dismissal'],
};
it('administra el catálogo de faltas; solo Talento humano y sin artículos repetidos', async () => {
  const staff = await staffFixture(scenario, 'faltas');

  expect((await scenario.post('/v1/hr/disciplinary-faults', staff.boss.session, body)).status).toBe(
    403,
  );
  const created = await scenario.post('/v1/hr/disciplinary-faults', staff.hr.session, body);
  expect(created.status, created.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(created.body);
  const again = { ...body, article: 'artículo 60, NUMERAL 2' };
  expect((await scenario.post('/v1/hr/disciplinary-faults', staff.hr.session, again)).status).toBe(
    409,
  );
  const updated = await scenario
    .patch(`/v1/hr/disciplinary-faults/${id}`, staff.hr.session, { ...body, active: false })
    .set('If-Match', '"1"');
  expect(updated.status, updated.text).toBe(204);
  const list = disciplinaryFaultListResponseSchema.parse(
    (await scenario.get('/v1/hr/disciplinary-faults', staff.hr.session)).body,
  );
  expect(list.data.find((item) => item.id === id)).toMatchObject({ active: false, version: 2 });
  const caseId = await openCase(scenario, staff);
  const inactive = await step(
    scenario,
    staff.hr,
    caseId,
    'cite',
    citation([id], weekdayAfter(scenario, 12)),
  );
  expect(inactive.status).toBe(422);
  const audits = await scenario.inTenant((tx) =>
    tx.auditEvent.count({
      where: { entityId: id, action: { startsWith: 'hr.disciplinary.fault_' } },
    }),
  );
  expect(audits).toBe(2);
});

it('la diligencia respeta cinco días hábiles completos desde la notificación', async () => {
  const staff = await staffFixture(scenario, 'termino');
  const faultId = await fault(scenario, staff.hr);
  const id = await openCase(scenario, staff);
  const soon = await step(
    scenario,
    staff.hr,
    id,
    'cite',
    citation([faultId], weekdayAfter(scenario, 3)),
  );
  expect(soon.status).toBe(422);
  expect(soon.text).toContain('días hábiles completos');
  const late = await citedCase(scenario, staff);
  const record = await availableFile(scenario, staff.hr);
  const verbal = {
    mode: 'verbal',
    statement: 'Explica los retrasos.',
    hearing_record_file_id: record,
  };
  const yesterday = addDays(bogotaToday(scenario.clock.now()), -1);
  await scenario.inTenant((tx) =>
    tx.hrDisciplinaryCase.update({
      where: { id: late.id },
      data: {
        openedOn: fromCalendarDate(addDays(yesterday, -4)),
        citedOn: fromCalendarDate(addDays(yesterday, -3)),
        notifiedOn: fromCalendarDate(addDays(yesterday, -2)),
        notifiedVia: 'platform',
        hearingOn: fromCalendarDate(yesterday),
      },
    }),
  );
  const early = await step(scenario, staff.hr, late.id, 'hearing', verbal);
  expect(early.status).toBe(409);
  expect(early.text).toContain('Cite de nuevo');
  const unsigned = await step(scenario, staff.hr, late.id, 'hearing', { mode: 'absent' });
  expect(unsigned.status).toBe(422);
});

it('notifica en papel con el recibido, desde la citación hasta hoy', async () => {
  const staff = await staffFixture(scenario, 'papel');
  const { id } = await citedCase(scenario, staff);
  const receipt = await availableFile(scenario, staff.hr);
  const future = addDays(bogotaToday(scenario.clock.now()), 1);
  const ahead = await step(scenario, staff.hr, id, 'notify', {
    notified_on: future,
    receipt_file_id: receipt,
  });
  expect(ahead.status).toBe(422);
  const today = bogotaToday(scenario.clock.now());
  const missing = await step(scenario, staff.hr, id, 'notify', {
    notified_on: today,
    receipt_file_id: uuidv7(),
  });
  expect(missing.status).toBe(422);
  const paper = await step(scenario, staff.hr, id, 'notify', {
    notified_on: today,
    receipt_file_id: receipt,
  });
  expect(paper.status, paper.text).toBe(204);
  const read = await scenario.post(`/v1/hr/disciplinary-cases/${id}/read`, staff.hr.session);
  expect(read.body).toMatchObject({
    notified_via: 'paper',
    documents: ['citation', 'notice_receipt'],
  });
});

it('solo impone sanciones que el reglamento prevé para faltas imputadas', async () => {
  const staff = await staffFixture(scenario, 'sancion');
  const record = await availableFile(scenario, staff.hr);
  const { id, faultId } = await heardCase(scenario, staff, record, ['warning']);
  const base = { proven_fault_ids: [faultId], reasoning: REASONING };
  const dismissal = await step(scenario, staff.hr, id, 'decide', {
    ...base,
    decision: 'dismissal',
  });
  expect(dismissal.status).toBe(422);
  expect(dismissal.text).toContain('art. 114');
  const other = await fault(scenario, staff.hr);
  const stranger = await step(scenario, staff.hr, id, 'decide', {
    ...base,
    decision: 'warning',
    proven_fault_ids: [other],
  });
  expect(stranger.status).toBe(422);
  const warning = await step(scenario, staff.hr, id, 'decide', { ...base, decision: 'warning' });
  expect(warning.status, warning.text).toBe(204);
});

it('la primera suspensión no pasa de 8 días ni empieza antes del término para impugnar', async () => {
  const staff = await staffFixture(scenario, 'suspension');
  const record = await availableFile(scenario, staff.hr);
  const { id, faultId } = await heardCase(scenario, staff, record);
  const base = { decision: 'suspension', proven_fault_ids: [faultId], reasoning: REASONING };
  const start = weekdayAfter(scenario, 14);
  const long = await step(scenario, staff.hr, id, 'decide', {
    ...base,
    suspension_days: 9,
    suspension_starts_on: start,
  });
  expect(long.status).toBe(422);
  expect(long.text).toContain('art. 112');
  const tomorrow = addDays(bogotaToday(scenario.clock.now()), 1);
  const hasty = await step(scenario, staff.hr, id, 'decide', {
    ...base,
    suspension_days: 3,
    suspension_starts_on: tomorrow,
  });
  expect(hasty.status).toBe(422);
  const ok = await step(scenario, staff.hr, id, 'decide', {
    ...base,
    suspension_days: 8,
    suspension_starts_on: start,
  });
  expect(ok.status, ok.text).toBe(204);
  const second = await heardCase(scenario, staff, await availableFile(scenario, staff.hr));
  const repeated = {
    ...base,
    proven_fault_ids: [second.faultId],
    suspension_days: 20,
    suspension_starts_on: start,
  };
  // La primera sanción aún se puede impugnar: no está en firme (B51, E6.2).
  const early = await step(scenario, staff.hr, second.id, 'decide', repeated);
  expect(early.status).toBe(422);
  await settleDecision(scenario, id);
  const repeat = await step(scenario, staff.hr, second.id, 'decide', repeated);
  expect(repeat.status, repeat.text).toBe(204);
});
