import {
  breakFollowUpSchema,
  breakProgramListResponseSchema,
  breakRecordListResponseSchema,
  breakSummarySchema,
  managedBreakMaterialListResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, fromCalendarDate } from '../../../src/modules/core/index.js';
import { availableFile } from '../hr/support/people-fixture.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  breakOf,
  draftMaterial,
  ensureProgram,
  materialBody,
  programBody,
  record,
  toBusinessDay,
} from './support/break-fixture.js';
import { at, created, sstFixture, today, type SstStaff } from './support/sst-fixture.js';

// Control de las pausas activas (B53, paso 1): SST ve el registro con nombres y anula con motivo;
// los demás que leen SST solo ven cifras; el programa no reescribe el pasado y nada cruza de una
// empresa a otra.

const scenario = new AccessScenario('control de pausas activas', 2_000);
const PROGRAMS = '/v1/sst/breaks/programs';
const MATERIALS = '/v1/sst/breaks/materials';

async function ready(label: string): Promise<SstStaff> {
  await toBusinessDay(scenario, 9);
  const f = await sstFixture(scenario, label);
  await ensureProgram(scenario, f);
  return f;
}

async function summary(person: Person) {
  const response = await scenario.get('/v1/sst/breaks/summary', person.session);
  expect(response.status, response.text).toBe(200);
  return { text: response.text, ...breakSummarySchema.parse(response.body) };
}

async function records(person: Person) {
  const response = await scenario.get('/v1/sst/breaks', person.session);
  return breakRecordListResponseSchema.parse(response.body).data;
}

async function onLeave(employeeId: string, userId: string, day: string): Promise<void> {
  await scenario.inTenant((tx) =>
    tx.hrLeaveRequest.create({
      data: {
        tenantId: scenario.tenant.id,
        employeeId,
        type: 'PRUEBA',
        startsOn: fromCalendarDate(day),
        endsOn: fromCalendarDate(day),
        days: 1,
        status: 'approved',
        requestedBy: userId,
        decidedBy: userId,
        decidedAt: scenario.clock.now(),
        requestKey: uuidv7(),
      },
    }),
  );
}

it('las cifras cuentan lo programado; Dirección las ve sin nombres', async () => {
  const f = await ready('control-cifras');
  const before = await summary(f.sst);
  const pause = breakOf(await record(scenario, f.worker));
  await onLeave(f.peerEmployeeId, f.hr.id, today(scenario));
  const direction = await scenario.person('control-direccion', ['DIRECCION']);
  const after = await summary(direction);
  expect(after.day.done).toBe(before.day.done + 1);
  expect(after.day.participants).toBe(before.day.participants + 1);
  // La persona ausente sale de lo programado: dos pausas menos.
  expect(after.day.programmed).toBe(before.day.programmed - 2);
  expect(after.days.at(-1)).toEqual(after.day);
  expect(after.text).not.toContain(f.workerEmployeeId);
  expect(after.text).not.toContain('Persona');
  expect((await scenario.get('/v1/sst/breaks', direction.session)).status).toBe(403);
  expect((await scenario.get('/v1/sst/breaks/follow-up', direction.session)).status).toBe(403);
  expect((await scenario.get('/v1/sst/breaks', f.boss.session)).status).toBe(403);

  const follow = breakFollowUpSchema.parse(
    (await scenario.get('/v1/sst/breaks/follow-up', f.sst.session)).body,
  );
  const lineOf = (id: string) => follow.data.find(({ employee }) => employee.id === id);
  expect(lineOf(f.workerEmployeeId)).toMatchObject({ absent: false, programmed: 2, counted: 1 });
  expect(lineOf(f.peerEmployeeId)).toMatchObject({ absent: true, programmed: 0 });
  expect((await records(f.sst)).find(({ id }) => id === pause.id)).toMatchObject({
    employee: { id: f.workerEmployeeId },
    position: 'Analista de prueba',
    area: 'Operación',
    form: 'self_marked',
    minutes: 5,
  });
});

it('SST anula con motivo: la pausa se conserva, deja de contar y queda en la auditoría', async () => {
  const f = await ready('control-anular');
  const pause = breakOf(await record(scenario, f.worker));
  const counted = (await summary(f.sst)).day.done;
  const path = `/v1/sst/breaks/${pause.id}/actions/void`;
  const body = { reason: 'Registro de prueba repetido' };
  expect((await at(scenario, path, f.boss, 1, body)).status).toBe(403);
  expect((await at(scenario, path, f.sst, 1, {})).status).toBe(422);
  expect((await at(scenario, path, f.sst, 9, body)).status).toBe(409);
  expect((await at(scenario, path, f.sst, 1, body)).status).toBe(204);
  expect((await at(scenario, path, f.sst, 2, body)).status).toBe(409);
  expect((await summary(f.sst)).day.done).toBe(counted - 1);
  expect((await records(f.sst)).find(({ id }) => id === pause.id)).toMatchObject({
    status: 'voided',
    counts: false,
    void_reason: body.reason,
  });
  const events = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: pause.id }, select: { action: true } }),
  );
  expect(events.map(({ action }) => action).sort()).toEqual(['sst.break.record', 'sst.break.void']);
});

it('un programa nuevo no cambia lo de ayer y reemplaza al que aún no empezaba', async () => {
  const f = await ready('control-programa');
  const day = today(scenario);
  const create = (validFrom: string, changes: object = {}) =>
    scenario.post(PROGRAMS, f.sst.session, programBody(validFrom, changes));
  expect((await create(addDays(day, -1))).status).toBe(422);
  expect((await create(day)).status).toBe(409);
  const later = created(await create(addDays(day, 10)));
  const next = created(
    await create(addDays(day, 1), { pauses_per_day: 1, suggested_times: ['11:00'] }),
  );
  const list = breakProgramListResponseSchema.parse(
    (await scenario.get(PROGRAMS, f.sst.session)).body,
  ).data;
  expect(list.map(({ id }) => id)).not.toContain(later);
  expect(list[0]).toMatchObject({ id: next, valid_to: null });
  expect(list[1]?.valid_to).toBe(day);
  expect((await summary(f.sst)).program?.pauses_per_day).toBe(2);
  expect((await scenario.post(PROGRAMS, f.hr.session, programBody(day))).status).toBe(403);
  const future = `/v1/sst/breaks/summary?date=${addDays(day, 1)}`;
  expect((await scenario.get(future, f.sst.session)).status).toBe(422);
});

it('un material necesita algo que seguir, un tipo del catálogo y la versión al día', async () => {
  const f = await ready('control-material');
  const post = (changes: object, key = uuidv7()) =>
    scenario.post(MATERIALS, f.sst.session, materialBody(changes)).set('Idempotency-Key', key);
  expect((await post({ type: 'NO_EXISTE' })).status).toBe(422);
  expect((await post({ file_id: uuidv7() })).status).toBe(422);
  const key = uuidv7();
  const once = created(await post({ title: 'Un solo material' }, key));
  expect(created(await post({ title: 'Un solo material' }, key))).toBe(once);
  expect((await post({ title: 'Otro distinto' }, key)).status).toBe(409);

  const empty = await draftMaterial(scenario, f, { steps: [] });
  const path = `${MATERIALS}/${empty}`;
  expect((await at(scenario, `${path}/actions/publish`, f.sst, 1)).status).toBe(422);
  const file = await availableFile(scenario, f.sst);
  const withFile = materialBody({ steps: [], file_id: file });
  expect((await scenario.patch(path, f.sst.session, withFile, 1)).status).toBe(204);
  expect((await at(scenario, `${path}/actions/publish`, f.sst, 1)).status).toBe(409);
  expect((await at(scenario, `${path}/actions/publish`, f.sst, 2)).status).toBe(204);
  const bare = materialBody({ steps: [] });
  expect((await scenario.patch(path, f.sst.session, bare, 3)).status).toBe(422);
  expect((await scenario.patch(path, f.hr.session, withFile, 3)).status).toBe(403);
  expect((await at(scenario, `${path}/actions/retire`, f.sst, 3)).status).toBe(204);
  expect((await scenario.patch(path, f.sst.session, withFile, 4)).status).toBe(409);
});

it('nada de una empresa se ve ni se cambia desde otra', async () => {
  const f = await ready('control-aislado');
  const pause = breakOf(await record(scenario, f.worker));
  const material = await draftMaterial(scenario, f);
  const stranger = await scenario.person('control-ajeno', ['SST'], {
    tenantId: scenario.otherTenant.id,
  });
  expect(await records(stranger)).toEqual([]);
  expect(await summary(stranger)).toMatchObject({ program: null, month: { programmed: 0 } });
  const list = managedBreakMaterialListResponseSchema.parse(
    (await scenario.get(MATERIALS, stranger.session)).body,
  );
  expect(list.data).toEqual([]);
  const body = { reason: 'No debería poder' };
  const voided = at(scenario, `/v1/sst/breaks/${pause.id}/actions/void`, stranger, 1, body);
  expect((await voided).status).toBe(404);
  const publish = at(scenario, `${MATERIALS}/${material}/actions/publish`, stranger, 1);
  expect((await publish).status).toBe(404);
});
