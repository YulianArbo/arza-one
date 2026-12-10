import {
  disciplinaryCaseSchema,
  downloadLinkResponseSchema,
  ownDisciplinaryListResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  citation,
  citedCase,
  fault,
  FACTS,
  heardCase,
  openCase,
  readyForHearing,
  REASONING,
  renderPdfs,
  step,
} from './support/discipline-fixture.js';
import { availableFile, staffFixture, weekdayAfter } from './support/people-fixture.js';

// Proceso disciplinario con debido proceso (B36, decisión 8; B51, E6.1): la citación trae faltas
// del reglamento y pruebas, el término corre desde la notificación, el colaborador se defiende
// desde «Mi espacio», la decisión queda motivada y en PDF, los textos van cifrados, cada lectura
// queda auditada y solo Talento humano gestiona el caso.

const scenario = new AccessScenario('proceso disciplinario');

async function own(worker: Person) {
  const response = await scenario.post('/v1/hr/me/disciplinary-cases/read', worker.session);
  return ownDisciplinaryListResponseSchema.parse(response.body).data;
}

function mine(worker: Person, id: string, action: string, body: object = {}) {
  return scenario.post(
    `/v1/hr/me/disciplinary-cases/${id}/actions/${action}`,
    worker.session,
    body,
  );
}

function ownLink(worker: Person, id: string, path: string) {
  return scenario.post(`/v1/hr/me/disciplinary-cases/${id}/${path}/download-link`, worker.session);
}

it('cita con faltas y pruebas, genera la citación y el colaborador la confirma', async () => {
  const staff = await staffFixture(scenario, 'disciplina');
  const faultId = await fault(scenario, staff.hr);
  const body = { employee_id: staff.workerEmployeeId, facts: FACTS };
  const denied = await scenario
    .post('/v1/hr/disciplinary-cases', staff.boss.session, body)
    .set('Idempotency-Key', uuidv7());
  expect(denied.status).toBe(403);
  const id = await openCase(scenario, staff);
  const stored = await scenario.inTenant((tx) =>
    tx.hrDisciplinaryCase.findFirstOrThrow({ where: { id } }),
  );
  expect(stored.factsEncrypted).not.toContain('tarde');
  expect(await own(staff.worker)).toEqual([]);
  const proof = await availableFile(scenario, staff.hr);
  const input = citation([faultId], weekdayAfter(scenario, 12), [proof]);
  const cited = await step(scenario, staff.hr, id, 'cite', input);
  expect(cited.status, cited.text).toBe(204);
  expect((await mine(staff.worker, id, 'acknowledge')).status).toBe(409);
  expect(await renderPdfs(scenario)).toMatchObject({ citations: 1 });
  const [seen] = await own(staff.worker);
  expect(seen).toMatchObject({ id, status: 'cited', facts: FACTS, hearing_time: '09:30' });
  expect(seen?.faults.map((item) => item.id)).toEqual([faultId]);
  expect(seen?.evidence).toMatchObject([{ party: 'company', file_name: 'soporte.pdf' }]);
  expect(seen?.documents).toEqual(['citation']);
  expect(seen).not.toHaveProperty('statement');
  expect((await mine(staff.worker, id, 'acknowledge')).status).toBe(204);
  expect((await mine(staff.worker, id, 'acknowledge')).status).toBe(409);
  expect((await own(staff.worker))[0]).toMatchObject({ notified_via: 'platform' });
  const link = await ownLink(staff.worker, id, 'documents/citation');
  expect(link.status, link.text).toBe(200);
  expect(downloadLinkResponseSchema.parse(link.body).url).toContain('http');
  const evidenceId = seen?.evidence[0]?.id ?? '';
  expect((await ownLink(staff.worker, id, `evidence/${evidenceId}`)).status).toBe(200);
  expect((await ownLink(staff.peer, id, 'documents/citation')).status).toBe(404);
});

it('el colaborador envía sus descargos escritos y Talento humano los valora', async () => {
  const staff = await staffFixture(scenario, 'disciplina-escrita');
  const { id, faultId } = await citedCase(scenario, staff);
  const defense = {
    defense: 'Los retrasos se debieron al cierre de la vía principal, que fue público.',
    evidence_file_ids: [await availableFile(scenario, staff.worker)],
  };
  expect((await mine(staff.worker, id, 'defense', defense)).status).toBe(409);
  expect((await mine(staff.worker, id, 'acknowledge')).status).toBe(204);
  const sent = await mine(staff.worker, id, 'defense', defense);
  expect(sent.status, sent.text).toBe(204);
  const twice = await mine(staff.worker, id, 'defense', { ...defense, evidence_file_ids: [] });
  expect(twice.status).toBe(409);
  const stored = await scenario.inTenant((tx) =>
    tx.hrDisciplinaryCase.findFirstOrThrow({ where: { id } }),
  );
  expect(stored.writtenDefenseEncrypted).not.toContain('vía');
  await readyForHearing(scenario, id);
  const heard = await step(scenario, staff.hr, id, 'hearing', { mode: 'written' });
  expect(heard.status, heard.text).toBe(204);
  const decided = await step(scenario, staff.hr, id, 'decide', {
    decision: 'archive',
    proven_fault_ids: [],
    reasoning: REASONING,
  });
  expect(decided.status, decided.text).toBe(204);
  expect(await renderPdfs(scenario)).toMatchObject({ decisions: 1 });
  const read = await scenario.post(`/v1/hr/disciplinary-cases/${id}/read`, staff.hr.session);
  const detail = disciplinaryCaseSchema.parse(read.body);
  expect(detail).toMatchObject({ status: 'decided', decision: 'archive', hearing_mode: 'written' });
  expect(detail.written_defense).toContain('vía principal');
  expect(detail.evidence.map((item) => item.party)).toEqual(['employee']);
  expect(detail.documents).toEqual(['citation', 'decision']);
  expect(detail.faults).toMatchObject([{ id: faultId, proven: false }]);
});

it('decide con motivación, faltas probadas y suspensión; la lectura queda auditada', async () => {
  const staff = await staffFixture(scenario, 'disciplina-decision');
  const record = await availableFile(scenario, staff.hr);
  const { id, faultId } = await heardCase(scenario, staff, record);
  const decided = await step(scenario, staff.hr, id, 'decide', {
    decision: 'suspension',
    proven_fault_ids: [faultId],
    suspension_days: 2,
    suspension_starts_on: weekdayAfter(scenario, 14),
    reasoning: REASONING,
  });
  expect(decided.status, decided.text).toBe(204);
  const read = await scenario.post(`/v1/hr/disciplinary-cases/${id}/read`, staff.hr.session);
  expect(disciplinaryCaseSchema.parse(read.body)).toMatchObject({
    status: 'decided',
    hearing_mode: 'verbal',
    statement: 'Reconoce los retrasos por transporte.',
    suspension_days: 2,
    faults: [{ id: faultId, proven: true }],
  });
  const [seen] = await own(staff.worker);
  expect(seen).toMatchObject({ decision: 'suspension', reasoning: REASONING });
  expect(seen).not.toHaveProperty('statement');
  const boss = await scenario.post(`/v1/hr/disciplinary-cases/${id}/read`, staff.boss.session);
  expect(boss.status).toBe(403);
  const actions = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: id }, select: { action: true } }),
  );
  expect(actions.map((event) => event.action)).toEqual(
    expect.arrayContaining([
      'hr.disciplinary.cite',
      'hr.disciplinary.citation_render',
      'hr.disciplinary.hearing',
      'hr.disciplinary.decide',
      'hr.disciplinary.read',
    ]),
  );
});

it('otra empresa no ve los procesos ni el catálogo de faltas', async () => {
  const staff = await staffFixture(scenario, 'disciplina-aislada');
  await citedCase(scenario, staff);
  const stranger = await scenario.person('disciplina-ajena', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await scenario.get('/v1/hr/disciplinary-cases', stranger.session)).body).toEqual({
    data: [],
  });
  expect((await scenario.get('/v1/hr/disciplinary-faults', stranger.session)).body).toEqual({
    data: [],
  });
});
