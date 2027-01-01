import { ownBreakSchema, type OwnBreak } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import {
  addDays,
  bogotaStartOf,
  fromCalendarDate,
  isBusinessDay,
  seedCore,
  workCalendarBetween,
} from '../../../../src/modules/core/index.js';
import { systemClock } from '../../../../src/platform/clock/clock.js';
import { apiDatabase } from '../../support/integration-database.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { MINUTE } from '../../iam/support/iam-fixtures.js';
import { at, created, today, type SstStaff } from './sst-fixture.js';

// Pausas activas de prueba (B53): el programa, el material y las acciones del colaborador. El reloj
// se lleva a una hora hábil para que el resultado no dependa del día en que corre la prueba.

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

export function programBody(validFrom: string, changes: object = {}): object {
  return {
    pauses_per_day: 2,
    min_minutes: 5,
    suggested_times: ['10:00', '15:30'],
    days: EVERY_DAY,
    reminder: false,
    valid_from: validFrom,
    ...changes,
  };
}

/** Adelanta el reloj hasta la hora dada (Colombia) del próximo día hábil. */
export async function toBusinessDay(s: AccessScenario, hour: number, minute = 0): Promise<string> {
  await seedCore(apiDatabase(), [s.tenant.id], systemClock);
  const from = addDays(today(s), 1);
  const calendar = await s.inTenant((tx) => workCalendarBetween(tx, from, addDays(from, 30)));
  let date = from;
  while (!isBusinessDay(date, calendar)) date = addDays(date, 1);
  const target = bogotaStartOf(date).getTime() + (hour * 60 + minute) * MINUTE;
  s.clock.advance(target - s.clock.now().getTime());
  return date;
}

/** Deja un programa que rige desde hoy; si ya empezó uno hoy, sirve el que está. */
export async function ensureProgram(s: AccessScenario, f: SstStaff): Promise<void> {
  const response = await s.post('/v1/sst/breaks/programs', f.sst.session, programBody(today(s)));
  if (![201, 409].includes(response.status)) throw new Error(response.text);
}

export function materialBody(changes: object = {}): object {
  return {
    title: `Rutina ${uuidv7().slice(-6)}`,
    type: 'VISUAL',
    minutes: 5,
    posture: 'sitting',
    steps: [{ title: 'Mire lejos de la pantalla', movement: 'far' }],
    source: 'Autor ficticio de prueba',
    ...changes,
  };
}

export async function draftMaterial(
  s: AccessScenario,
  f: SstStaff,
  changes: object = {},
): Promise<string> {
  const response = await s
    .post('/v1/sst/breaks/materials', f.sst.session, materialBody(changes))
    .set('Idempotency-Key', uuidv7());
  if (response.status !== 201) throw new Error(response.text);
  return created(response);
}

export async function publishedMaterial(
  s: AccessScenario,
  f: SstStaff,
  changes: object = {},
): Promise<string> {
  const id = await draftMaterial(s, f, changes);
  await at(s, `/v1/sst/breaks/materials/${id}/actions/publish`, f.sst, 1).expect(204);
  return id;
}

export function start(
  s: AccessScenario,
  person: Person,
  materialId: string,
  key: string = uuidv7(),
): request.Test {
  return s
    .post('/v1/sst/me/breaks/actions/start', person.session, { material_id: materialId })
    .set('Idempotency-Key', key);
}

export function record(
  s: AccessScenario,
  person: Person,
  body: object = { activity: 'own', minutes: 5 },
  key: string = uuidv7(),
): request.Test {
  return s
    .post('/v1/sst/me/breaks/actions/record', person.session, body)
    .set('Idempotency-Key', key);
}

export function act(
  s: AccessScenario,
  person: Person,
  target: Pick<OwnBreak, 'id' | 'version'>,
  action: 'pause' | 'resume' | 'finish',
): request.Test {
  return at(s, `/v1/sst/me/breaks/${target.id}/actions/${action}`, person, target.version);
}

export function breakOf(response: request.Response): OwnBreak {
  if (response.status >= 300) throw new Error(response.text);
  return ownBreakSchema.parse(response.body);
}

/** Lleva una pausa ya registrada al mes anterior; devuelve ese mes, «AAAA-MM». */
export async function toLastMonth(s: AccessScenario, breakId: string): Promise<string> {
  const day = addDays(`${today(s).slice(0, 7)}-01`, -1);
  const startedAt = new Date(`${day}T15:00:00Z`);
  await s.inTenant((tx) =>
    tx.sstBreak.update({
      where: { id: breakId },
      data: {
        onDate: fromCalendarDate(day),
        startedAt,
        finishedAt: new Date(startedAt.getTime() + 5 * MINUTE),
      },
    }),
  );
  return day.slice(0, 7);
}

export async function planItem(s: AccessScenario, f: SstStaff): Promise<string> {
  const date = today(s);
  const body = {
    year: Number(date.slice(0, 4)),
    activity: 'Pausas activas del mes',
    responsible_id: f.sst.id,
    due_on: date,
  };
  return created(await s.post('/v1/sst/work-plan', f.sst.session, body));
}
