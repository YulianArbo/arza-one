import {
  disciplinaryCaseSchema,
  disciplinaryListResponseSchema,
  ownDisciplinaryListResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { bogotaToday } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  decidedCase,
  heardCase,
  REASONING,
  renderPdfs,
  settleDecision,
  step,
  versionOf,
} from './support/discipline-fixture.js';
import { availableFile, staffFixture, weekdayAfter, type Staff } from './support/people-fixture.js';

// Impugnación de la decisión disciplinaria (B51, E6.2, decisión 55): el colaborador impugna dentro
// de cinco días hábiles; la Dirección la resuelve, nunca quien decidió; la respuesta nunca agrava
// la sanción y la suspensión vuelve a empezar después de la respuesta.

const s = new AccessScenario('impugnación disciplinaria');
const APPEALS = '/v1/hr/disciplinary-appeals';
const OWN = '/v1/hr/me/disciplinary-cases';
const REASONS = 'El jefe me autorizó la salida por correo; adjunto la prueba que no se valoró.';
const REVIEW =
  'El correo prueba la autorización de una de las salidas; la sanción se reduce por proporcionalidad.';

function appeal(worker: Person, id: string, evidence: readonly string[] = []) {
  return s.post(`${OWN}/${id}/actions/appeal`, worker.session, {
    reasons: REASONS,
    evidence_file_ids: evidence,
  });
}

async function resolve(person: Person, id: string, body: object) {
  const version = await versionOf(s, id);
  return s
    .post(`${APPEALS}/${id}/actions/resolve`, person.session, { reasoning: REVIEW, ...body })
    .set('If-Match', `"${String(version)}"`);
}

async function own(worker: Person, id: string) {
  const response = await s.post(`${OWN}/read`, worker.session);
  return ownDisciplinaryListResponseSchema.parse(response.body).data.find((item) => item.id === id);
}

interface Appealed {
  readonly staff: Staff;
  readonly judge: Person;
  readonly director: Person;
  readonly id: string;
}

/** Suspensión de 5 días decidida por quien también es Dirección, impugnada con una prueba. */
async function appealedSuspension(label: string): Promise<Appealed> {
  const staff = await staffFixture(s, label);
  const judge = await s.person(`${label}-juez`, ['TALENTO_HUMANO', 'DIRECCION']);
  const director = await s.person(`${label}-dir`, ['DIRECCION']);
  const { id } = await decidedCase(s, staff, judge, {
    decision: 'suspension',
    suspension_days: 5,
    suspension_starts_on: weekdayAfter(s, 14),
  });
  expect((await own(staff.worker, id))?.appeal_until).not.toBeNull();
  const filed = await appeal(staff.worker, id, [await availableFile(s, staff.worker)]);
  expect(filed.status, filed.text).toBe(204);
  return { staff, judge, director, id };
}

it('el colaborador impugna una vez; solo la Dirección la ve y nunca quien decidió', async () => {
  const { staff, judge, director, id } = await appealedSuspension('impugna');
  expect((await appeal(staff.worker, id)).status).toBe(409);
  expect(await own(staff.worker, id)).toMatchObject({
    appeal_status: 'pending',
    appeal: REASONS,
    appealed_decision: 'suspension',
    appealed_suspension_days: 5,
  });
  expect((await s.get(APPEALS, staff.hr.session)).status).toBe(403);
  expect((await s.get(APPEALS, staff.worker.session)).status).toBe(403);
  const self = await resolve(judge, id, { outcome: 'confirmed' });
  expect(self.status).toBe(409);
  expect(self.text).toContain('otra persona');

  const list = disciplinaryListResponseSchema.parse((await s.get(APPEALS, director.session)).body);
  expect(list.data.find((item) => item.id === id)).toMatchObject({ appeal_status: 'pending' });
  const detail = disciplinaryCaseSchema.parse(
    (await s.post(`${APPEALS}/${id}/read`, director.session)).body,
  );
  expect(detail).toMatchObject({ appeal: REASONS, statement: expect.any(String) as string });
  const evidence = detail.evidence.at(-1);
  const link = await s.post(
    `${APPEALS}/${id}/evidence/${evidence?.id ?? ''}/download-link`,
    director.session,
  );
  expect(link.status, link.text).toBe(200);
});

it('la Dirección cambia la sanción por una más leve, nunca por una más grave', async () => {
  const { staff, director, id } = await appealedSuspension('aligera');
  const heavier = await resolve(director, id, {
    outcome: 'modified',
    decision: 'suspension',
    suspension_days: 6,
    suspension_starts_on: weekdayAfter(s, 3),
  });
  expect(heavier.status).toBe(422);
  expect(heavier.text).toContain('más leve');
  const lighter = await resolve(director, id, { outcome: 'modified', decision: 'warning' });
  expect(lighter.status, lighter.text).toBe(204);
  expect((await resolve(director, id, { outcome: 'revoked' })).status).toBe(409);

  expect(await renderPdfs(s)).toMatchObject({ reviews: 1 });
  expect(await own(staff.worker, id)).toMatchObject({
    decision: 'warning',
    appeal_status: 'resolved',
    review_outcome: 'modified',
    review_reasoning: REVIEW,
    suspension_days: null,
    documents: expect.arrayContaining(['review']) as string[],
  });
  const answer = await s.post(`${OWN}/${id}/documents/review/download-link`, staff.worker.session);
  expect(answer.status, answer.text).toBe(200);
  const audits = await s.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: id }, select: { action: true } }),
  );
  expect(audits.map(({ action }) => action)).toEqual(
    expect.arrayContaining([
      'hr.disciplinary.appeal',
      'hr.disciplinary.review',
      'hr.disciplinary.review_render',
    ]),
  );
});

it('confirma una suspensión solo con un inicio posterior a la respuesta', async () => {
  const staff = await staffFixture(s, 'confirma');
  const director = await s.person('confirma-dir', ['DIRECCION']);
  const { id } = await decidedCase(s, staff, staff.hr, {
    decision: 'suspension',
    suspension_days: 3,
    suspension_starts_on: weekdayAfter(s, 14),
  });
  expect((await appeal(staff.worker, id)).status).toBe(204);
  expect((await resolve(director, id, { outcome: 'confirmed' })).status).toBe(422);
  const confirmed = await resolve(director, id, {
    outcome: 'confirmed',
    suspension_starts_on: weekdayAfter(s, 3),
  });
  expect(confirmed.status, confirmed.text).toBe(204);
  expect(await own(staff.worker, id)).toMatchObject({
    decision: 'suspension',
    suspension_days: 3,
    suspension_starts_on: weekdayAfter(s, 3),
  });
});

it('solo se impugna una sanción y dentro de los cinco días hábiles', async () => {
  const staff = await staffFixture(s, 'termino');
  const director = await s.person('termino-dir', ['DIRECCION']);
  const archived = await decidedCase(s, staff, staff.hr, { decision: 'archive' });
  expect((await own(staff.worker, archived.id))?.appeal_until).toBeNull();
  expect((await appeal(staff.worker, archived.id)).status).toBe(409);
  const warning = await decidedCase(s, staff, staff.hr, { decision: 'warning' });
  expect((await appeal(staff.peer, warning.id)).status).toBe(404);
  await settleDecision(s, warning.id);
  const late = await appeal(staff.worker, warning.id);
  expect(late.status).toBe(409);
  expect(late.text).toContain('terminó');
  expect((await s.post(`${APPEALS}/${warning.id}/read`, director.session)).status).toBe(404);
});

it('revocar archiva el caso; otra empresa no ve las impugnaciones', async () => {
  const staff = await staffFixture(s, 'revoca');
  const director = await s.person('revoca-dir', ['DIRECCION']);
  const { id } = await decidedCase(s, staff, staff.hr, { decision: 'warning' });
  expect((await appeal(staff.worker, id)).status).toBe(204);
  const stranger = await s.person('revoca-ajena', ['DIRECCION'], { tenantId: s.otherTenant.id });
  expect((await s.get(APPEALS, stranger.session)).body).toEqual({ data: [] });
  expect((await s.post(`${APPEALS}/${id}/read`, stranger.session)).status).toBe(404);
  const revoked = await resolve(director, id, { outcome: 'revoked' });
  expect(revoked.status, revoked.text).toBe(204);
  const result = await own(staff.worker, id);
  expect(result).toMatchObject({ decision: 'archive', review_outcome: 'revoked' });
  expect(result?.faults.every((item) => !item.proven)).toBe(true);
});

it('no resuelve una impugnación inexistente ni con una versión desactualizada', async () => {
  const { director, id } = await appealedSuspension('version');
  const attempt = (target: string, version: number) =>
    s
      .post(`${APPEALS}/${target}/actions/resolve`, director.session, {
        outcome: 'revoked',
        reasoning: REVIEW,
      })
      .set('If-Match', String(version));
  expect((await attempt(uuidv7(), 1)).status).toBe(404);
  expect((await attempt(id, (await versionOf(s, id)) - 1)).status).toBe(409);
  const read = await s.post(`${APPEALS}/${id}/read`, director.session);
  expect(disciplinaryCaseSchema.parse(read.body).appeal_status).toBe('pending');
});

it('la Dirección puede descargar la decisión original, pero no un documento sin emitir', async () => {
  const { director, id } = await appealedSuspension('documentos');
  await renderPdfs(s);
  const root = `${APPEALS}/${id}`;
  const link = (path: string) => s.post(`${root}/${path}/download-link`, director.session);
  expect((await link('documents/decision')).status).toBe(200);
  expect((await link('documents/review')).status).toBe(404);
  expect((await link(`evidence/${uuidv7()}`)).status).toBe(404);
});

it('reduce los días de suspensión solo con un nuevo inicio posterior a la respuesta', async () => {
  const { staff, director, id } = await appealedSuspension('reduce-dias');
  const shorter = { outcome: 'modified', decision: 'suspension', suspension_days: 2 };
  const early = await resolve(director, id, {
    ...shorter,
    suspension_starts_on: bogotaToday(s.clock.now()),
  });
  expect(early.status, early.text).toBe(422);
  expect(early.text).toContain('después de esta respuesta');
  const start = weekdayAfter(s, 5);
  const done = await resolve(director, id, { ...shorter, suspension_starts_on: start });
  expect(done.status, done.text).toBe(204);
  expect(await own(staff.worker, id)).toMatchObject({
    review_outcome: 'modified',
    appealed_suspension_days: 5,
    suspension_days: 2,
    suspension_starts_on: start,
  });
});

it('rechaza una prueba que no está disponible sin registrar la impugnación', async () => {
  const staff = await staffFixture(s, 'prueba-no-disponible');
  const { id } = await decidedCase(s, staff, staff.hr, { decision: 'warning' });
  const missing = await appeal(staff.worker, id, [uuidv7()]);
  expect(missing.status, missing.text).toBe(422);
  expect(missing.text).toContain('no está disponible');
  expect(await own(staff.worker, id)).toMatchObject({ appeal_status: 'none' });
});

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
  expect((await appeal(staff.worker, warning.id)).status).toBe(204);
  expect((await decide()).status).toBe(422);
  expect((await resolve(director, warning.id, { outcome: 'confirmed' })).status).toBe(204);
  const firm = await decide();
  expect(firm.status, firm.text).toBe(204);
});
