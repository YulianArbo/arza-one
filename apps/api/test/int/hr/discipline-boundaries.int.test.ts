import {
  disciplinaryCaseSchema,
  disciplinaryListResponseSchema,
  hrCreatedResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday, fromCalendarDate } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  citation,
  citedCase,
  FACTS,
  fault,
  openCase,
  readyForHearing,
  REASONING,
  renderPdfs,
  step,
} from './support/discipline-fixture.js';
import { availableFile, staffFixture, weekdayAfter } from './support/people-fixture.js';

const s = new AccessScenario('límites del proceso disciplinario');
const CASES = '/v1/hr/disciplinary-cases';
const OWN = '/v1/hr/me/disciplinary-cases';
const DEFENSE = 'Presento mi versión y solicito que se valoren las pruebas aportadas.';

function cite(person: Person, id: string, body: object) {
  return step(s, person, id, 'cite', body);
}

function acknowledge(person: Person, id: string) {
  return s.post(`${OWN}/${id}/actions/acknowledge`, person.session);
}

async function read(person: Person, id: string) {
  const response = await s.post(`${CASES}/${id}/read`, person.session);
  return disciplinaryCaseSchema.parse(response.body);
}

it('reintenta la apertura con la misma clave, sin permitir reutilizarla para otro colaborador', async () => {
  const staff = await staffFixture(s, 'apertura');
  const key = uuidv7();
  const open = (employee_id: string) =>
    s.post(CASES, staff.hr.session, { employee_id, facts: FACTS }).set('Idempotency-Key', key);
  const original = await open(staff.workerEmployeeId);
  expect(original.status, original.text).toBe(201);
  const same = await open(staff.workerEmployeeId);
  expect(same.status, same.text).toBe(201);
  expect(same.body).toEqual(original.body);
  expect((await open(staff.peerEmployeeId)).status).toBe(409);

  const list = await s.get(CASES, staff.hr.session);
  const { data } = disciplinaryListResponseSchema.parse(list.body);
  const created = hrCreatedResponseSchema.parse(original.body);
  const summary = data.find(({ id }) => id === created.id);
  expect(summary).toMatchObject({ status: 'opened', employee: { id: staff.workerEmployeeId } });
  expect(summary).not.toHaveProperty('facts');
  expect((await s.post(`${CASES}/${uuidv7()}/read`, staff.hr.session)).status).toBe(404);
  expect((await s.post(`${OWN}/read`, staff.hr.session)).body).toEqual({ data: [] });
});

it('no permite editar faltas inexistentes, duplicar su artículo ni usar una versión vieja', async () => {
  const { hr } = await staffFixture(s, 'catalogo');
  const original = await fault(s, hr);
  const another = await fault(s, hr);
  const patch = (id: string, version: number, article: string) =>
    s.patch(
      `/v1/hr/disciplinary-faults/${id}`,
      hr.session,
      { article, description: FACTS, severity: 'minor', sanctions: ['warning'], active: true },
      version,
    );
  const record = await s.inTenant((tx) =>
    tx.hrDisciplinaryFault.findUniqueOrThrow({ where: { id: original } }),
  );
  expect((await patch(uuidv7(), 1, record.article)).status).toBe(404);
  expect((await patch(another, 1, record.article.toUpperCase())).status).toBe(409);
  const changed = await patch(original, record.version, record.article);
  expect(changed.status, changed.text).toBe(204);
  expect((await patch(original, record.version, record.article)).status).toBe(409);
});

it('al recitar reemplaza las faltas, conserva las pruebas previas y exige otro recibido', async () => {
  const staff = await staffFixture(s, 'recitacion');
  const { id, faultId } = await citedCase(s, staff);
  const second = await fault(s, staff.hr);
  const proof = await availableFile(s, staff.hr);
  const firstRevision = citation([faultId, second], weekdayAfter(s, 15), [proof]);
  expect((await acknowledge(staff.worker, id)).status).toBe(204);
  const stale = await s
    .post(`${CASES}/${id}/actions/cite`, staff.hr.session, firstRevision)
    .set('If-Match', '"1"');
  expect(stale.status).toBe(409);
  expect((await cite(staff.hr, id, firstRevision)).status).toBe(204);
  const nextDate = weekdayAfter(s, 21);
  const repeated = await cite(staff.hr, id, citation([second], nextDate, [proof]));
  expect(repeated.status).toBe(409);
  const unavailable = await cite(staff.hr, id, citation([second], nextDate, [uuidv7()]));
  expect(unavailable.status).toBe(422);
  expect((await cite(staff.hr, id, citation([second], nextDate))).status).toBe(204);
  const revised = await read(staff.hr, id);
  expect(revised).toMatchObject({ hearing_on: nextDate, notified_on: null, documents: [] });
  expect(revised.faults).toMatchObject([{ id: second }]);
  expect(revised.evidence).toMatchObject([{ party: 'company' }]);
  expect((await acknowledge(staff.worker, id)).status).toBe(409);
  expect(await renderPdfs(s)).toMatchObject({ citations: 1 });
  expect((await acknowledge(staff.worker, id)).status).toBe(204);
});

it('impide cerrar un caso abierto o registrar una diligencia antes de su citación y fecha', async () => {
  const staff = await staffFixture(s, 'orden');
  const id = await openCase(s, staff);
  const hearing = { mode: 'written' };
  const paper = {
    receipt_file_id: await availableFile(s, staff.hr),
    notified_on: bogotaToday(s.clock.now()),
  };
  expect((await step(s, staff.hr, id, 'notify', paper)).status).toBe(409);
  expect((await step(s, staff.hr, id, 'hearing', hearing)).status).toBe(409);
  const outcome = { decision: 'archive', reasoning: REASONING };
  expect((await step(s, staff.hr, id, 'decide', outcome)).status).toBe(409);
  const rule = await fault(s, staff.hr);
  const citationInput = citation([rule], weekdayAfter(s, 12));
  expect((await cite(staff.hr, id, citationInput)).status).toBe(204);
  expect((await step(s, staff.hr, id, 'hearing', hearing)).text).toContain('aún no ha recibido');
  await renderPdfs(s);
  const before = { ...paper, notified_on: addDays(paper.notified_on, -1) };
  expect((await step(s, staff.hr, id, 'notify', before)).status).toBe(422);
  expect((await acknowledge(staff.worker, id)).status).toBe(204);
  expect((await step(s, staff.hr, id, 'hearing', hearing)).status).toBe(422);
  await readyForHearing(s, id);
  const written = await step(s, staff.hr, id, 'hearing', hearing);
  expect(written.text).toContain('no envió descargos escritos');
  const late = await s.post(`${OWN}/${id}/actions/defense`, staff.worker.session, {
    defense: DEFENSE,
  });
  expect(late.status, late.text).toBe(409);
  expect(late.text).toContain('ya terminó');
  expect((await read(staff.hr, id)).status).toBe('cited');
});

it('registra una inasistencia sin divulgar notas internas al colaborador', async () => {
  const staff = await staffFixture(s, 'inasistencia');
  const { id, faultId } = await citedCase(s, staff, ['dismissal']);
  await readyForHearing(s, id);
  const notes = { union_representatives: 'Delegación sindical', adjustments: 'Acceso asistido' };
  const record = {
    mode: 'absent',
    hearing_record_file_id: await availableFile(s, staff.hr),
    ...notes,
  };
  const result = await step(s, staff.hr, id, 'hearing', record);
  expect(result.status, result.text).toBe(204);
  expect(await read(staff.hr, id)).toMatchObject({ hearing_mode: 'absent', ...notes });
  const own = await s.post(`${OWN}/read`, staff.worker.session);
  expect(own.text).not.toContain(notes.union_representatives);
  expect(own.text).not.toContain(notes.adjustments);
  const byWorker = await s.post(`${OWN}/${id}/actions/defense`, staff.worker.session, {
    defense: DEFENSE,
  });
  expect(byWorker.status).toBe(409);
  expect((await cite(staff.hr, id, citation([faultId], weekdayAfter(s, 14)))).status).toBe(409);
  const decision = { decision: 'dismissal', proven_fault_ids: [faultId], reasoning: REASONING };
  expect((await step(s, staff.hr, id, 'decide', decision)).status).toBe(204);
  expect(await renderPdfs(s)).toMatchObject({ decisions: 1 });
  expect(await read(staff.hr, id)).toMatchObject({
    decision: 'dismissal',
    documents: ['citation', 'hearing_record', 'decision'],
  });
});

it('no emite enlaces para una prueba ausente o una decisión todavía inexistente', async () => {
  const staff = await staffFixture(s, 'enlaces');
  const { id } = await citedCase(s, staff);
  const paths = [`evidence/${uuidv7()}`, 'documents/decision'];
  for (const path of paths) {
    const link = await s.post(`${OWN}/${id}/${path}/download-link`, staff.worker.session);
    expect(link.status, link.text).toBe(404);
  }
  const staleFileId = uuidv7();
  await s.inTenant((tx) =>
    tx.hrDisciplinaryEvidence.create({
      data: {
        tenantId: s.tenant.id,
        caseId: id,
        fileId: staleFileId,
        addedOn: fromCalendarDate(bogotaToday(s.clock.now())),
        party: 'company',
      },
    }),
  );
  expect((await read(staff.hr, id)).evidence).toMatchObject([
    { file_name: 'Archivo no disponible' },
  ]);
});
