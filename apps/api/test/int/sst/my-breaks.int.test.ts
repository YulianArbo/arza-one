import {
  breakMaterialListResponseSchema,
  myBreaksSchema,
  ownBreakAdjustmentResponseSchema,
  breakAdjustmentListResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { MINUTE } from '../iam/support/iam-fixtures.js';
import {
  act,
  breakOf,
  draftMaterial,
  ensureProgram,
  publishedMaterial,
  record,
  start,
  toBusinessDay,
} from './support/break-fixture.js';
import { at, put, removeAt, sstFixture, type SstStaff } from './support/sst-fixture.js';

// Pausas activas del colaborador (B53, paso 1): el servidor pone la persona y la hora, la pausa
// corta no suma, un doble envío no cuenta dos veces y lo que alguien evita solo lo ven esa persona
// y SST.

const scenario = new AccessScenario('pausas activas propias', 2_000);
const ADJUSTMENT = '/v1/sst/me/breaks/adjustment';

async function mine(person: Person) {
  const response = await scenario.get('/v1/sst/me/breaks', person.session);
  expect(response.status, response.text).toBe(200);
  return myBreaksSchema.parse(response.body);
}

async function ready(label: string, hour = 9, minute = 0): Promise<SstStaff> {
  await toBusinessDay(scenario, hour, minute);
  return sstFixture(scenario, label);
}

it('sin programa no se registra; con programa, la guiada descuenta lo detenido', async () => {
  const f = await ready('pausa-guiada');
  const material = await publishedMaterial(scenario, f, { title: 'Descanso de prueba' });
  expect((await mine(f.worker)).state).toBe('no_program');
  expect((await start(scenario, f.worker, material)).status).toBe(409);
  await ensureProgram(scenario, f);
  expect(await mine(f.worker)).toMatchObject({
    state: 'programmed',
    programmed: 2,
    counted: 0,
    next_time: '10:00',
  });

  const open = breakOf(await start(scenario, f.worker, material));
  expect(open).toMatchObject({ status: 'open', form: 'guided', activity: 'Descanso de prueba' });
  scenario.clock.advance(3 * MINUTE);
  const paused = breakOf(await act(scenario, f.worker, open, 'pause'));
  expect(breakOf(await act(scenario, f.worker, paused, 'pause')).version).toBe(paused.version);
  scenario.clock.advance(20 * MINUTE);
  const resumed = breakOf(await act(scenario, f.worker, paused, 'resume'));
  expect(resumed).toMatchObject({ paused_at: null, paused_seconds: 1200 });
  scenario.clock.advance(2 * MINUTE);
  const done = breakOf(await act(scenario, f.worker, resumed, 'finish'));
  expect(done).toMatchObject({ status: 'done', minutes: 5, counts: true });
  expect(breakOf(await act(scenario, f.worker, resumed, 'finish')).id).toBe(done.id);
  const after = await mine(f.worker);
  expect(after).toMatchObject({ counted: 1, next_time: '15:30', open: null });
  expect(after.history).toHaveLength(1);
});

it('la corta se guarda pero no suma, y la que pasa de una hora se descarta', async () => {
  const f = await ready('pausa-corta');
  await ensureProgram(scenario, f);
  const material = await publishedMaterial(scenario, f);
  const short = breakOf(await start(scenario, f.worker, material));
  scenario.clock.advance(4 * MINUTE + 59_000);
  expect(breakOf(await act(scenario, f.worker, short, 'finish'))).toMatchObject({
    minutes: 4,
    counts: false,
  });
  expect(await mine(f.worker)).toMatchObject({ counted: 0 });

  const forgotten = breakOf(await start(scenario, f.worker, material));
  scenario.clock.advance(61 * MINUTE);
  expect((await act(scenario, f.worker, forgotten, 'finish')).status).toBe(409);
  const view = await mine(f.worker);
  expect(view.open).toBeNull();
  expect(view.history.map(({ id }) => id)).not.toContain(forgotten.id);
  expect((await start(scenario, f.worker, material)).status).toBe(201);
});

it('un doble envío no crea dos pausas y nunca quedan dos en curso', async () => {
  const f = await ready('pausa-doble');
  await ensureProgram(scenario, f);
  const material = await publishedMaterial(scenario, f);
  const key = uuidv7();
  const same = await Promise.all([
    record(scenario, f.worker, undefined, key),
    record(scenario, f.worker, undefined, key),
  ]);
  expect(new Set(same.map((response) => breakOf(response).id)).size).toBe(1);
  expect((await start(scenario, f.worker, material, key)).status).toBe(409);
  // Otra llave en el mismo rato: se cruza con la que ya registró.
  expect((await record(scenario, f.worker)).status).toBe(409);

  await Promise.all([start(scenario, f.worker, material), start(scenario, f.worker, material)]);
  const open = await scenario.inTenant((tx) =>
    tx.sstBreak.count({ where: { employeeId: f.workerEmployeeId, status: 'open' } }),
  );
  expect(open).toBe(1);
});

it('a las 11:59 p. m. cuenta para ese día y a las 12:01 a. m. no se registra la de ayer', async () => {
  const f = await ready('pausa-medianoche', 23, 58);
  await ensureProgram(scenario, f);
  const material = await publishedMaterial(scenario, f);
  const { date } = await mine(f.worker);
  const night = breakOf(await start(scenario, f.worker, material));
  scenario.clock.advance(6 * MINUTE);
  const done = breakOf(await act(scenario, f.worker, night, 'finish'));
  expect(done).toMatchObject({ date, minutes: 6, counts: true });
  expect((await mine(f.worker)).date > date).toBe(true);
  expect((await record(scenario, f.peer)).status).toBe(422);
});

it('nadie registra por otro ni manda la hora, y cada quien ve solo lo suyo', async () => {
  const f = await ready('pausa-ajena');
  await ensureProgram(scenario, f);
  const material = await publishedMaterial(scenario, f);
  const own = breakOf(await start(scenario, f.worker, material));
  expect((await act(scenario, f.peer, own, 'finish')).status).toBe(404);
  const forged = { activity: 'own', minutes: 5, employee_id: f.workerEmployeeId };
  expect((await record(scenario, f.peer, forged)).status).toBe(422);
  const dated = { activity: 'own', minutes: 5, started_at: '2026-01-05T15:00:00Z' };
  expect((await record(scenario, f.peer, dated)).status).toBe(422);
  expect((await mine(f.peer)).history).toEqual([]);
  const outsider = await scenario.person('pausa-sin-permiso', ['COMERCIAL']);
  expect((await scenario.get('/v1/sst/me/breaks', outsider.session)).status).toBe(403);
});

it('el colaborador solo ve lo publicado; retirarlo no cambia su registro', async () => {
  const f = await ready('pausa-material');
  await ensureProgram(scenario, f);
  const draft = await draftMaterial(scenario, f);
  const material = await publishedMaterial(scenario, f, { title: 'Nombre de ese día' });
  const list = async () =>
    breakMaterialListResponseSchema
      .parse((await scenario.get('/v1/sst/me/breaks/materials', f.worker.session)).body)
      .data.map(({ id }) => id);
  expect(await list()).toContain(material);
  expect(await list()).not.toContain(draft);
  expect((await start(scenario, f.worker, draft)).status).toBe(422);
  const body = { activity: 'material', material_id: material, minutes: 5 };
  expect((await record(scenario, f.worker, body)).status).toBe(201);
  await at(scenario, `/v1/sst/breaks/materials/${material}/actions/retire`, f.sst, 2).expect(204);
  expect(await list()).not.toContain(material);
  expect((await mine(f.worker)).history[0]?.activity).toBe('Nombre de ese día');
});

it('lo que alguien evita va cifrado, no queda en la auditoría y se borra al retirarlo', async () => {
  const f = await ready('pausa-ajuste');
  await ensureProgram(scenario, f);
  const material = await publishedMaterial(scenario, f);
  expect((await put(scenario, ADJUSTMENT, f.worker, { avoid: ['NO_EXISTE'] })).status).toBe(422);
  expect((await put(scenario, ADJUSTMENT, f.worker, { avoid: ['DE_PIE'] })).status).toBe(204);
  const read = '/v1/sst/breaks/adjustments/read';
  expect((await scenario.post(read, f.boss.session)).status).toBe(403);
  const response = await scenario.post(read, f.sst.session);
  const asked = breakAdjustmentListResponseSchema
    .parse(response.body)
    .data.find(({ employee }) => employee.id === f.workerEmployeeId);
  expect(asked).toMatchObject({ avoid: [{ code: 'DE_PIE' }], attended: false });
  const assign = `/v1/sst/breaks/adjustments/${asked?.id ?? ''}/actions/assign`;
  expect((await at(scenario, assign, f.sst, 1, { material_id: material })).status).toBe(204);
  expect((await at(scenario, assign, f.sst, 1, { material_id: material })).status).toBe(409);
  expect((await mine(f.worker)).routine?.id).toBe(material);
  expect((await mine(f.peer)).routine).toBeNull();

  const stored = await scenario.inTenant((tx) =>
    tx.sstBreakAdjustment.findFirstOrThrow({ where: { employeeId: f.workerEmployeeId } }),
  );
  expect(stored.avoidEncrypted).not.toContain('DE_PIE');
  const events = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({
      where: { entityType: 'sst_break_adjustment' },
      select: { action: true, changes: true },
    }),
  );
  expect(events.length).toBeGreaterThanOrEqual(3);
  expect(JSON.stringify(events)).not.toContain('DE_PIE');

  expect((await removeAt(scenario, ADJUSTMENT, f.worker, 1)).status).toBe(204);
  expect((await removeAt(scenario, ADJUSTMENT, f.worker, 1)).status).toBe(404);
  const own = await scenario.get(ADJUSTMENT, f.worker.session);
  expect(ownBreakAdjustmentResponseSchema.parse(own.body).data).toBeNull();
  const erased = await scenario.inTenant((tx) =>
    tx.sstBreakAdjustment.findFirstOrThrow({ where: { id: stored.id } }),
  );
  expect(erased.avoidEncrypted).toBeNull();
});
