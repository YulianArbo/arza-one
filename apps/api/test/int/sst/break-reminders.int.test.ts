import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { fromCalendarDate } from '../../../src/modules/core/index.js';
import { publishTenantEvents } from '../../../src/modules/ntf/application/publisher.js';
import { seedNotificationTemplates } from '../../../src/modules/ntf/index.js';
import { remindBreaks } from '../../../src/modules/sst/index.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { apiDatabase } from '../support/integration-database.js';
import {
  breakOf,
  publishedMaterial,
  programBody,
  record,
  toBusinessDay,
} from './support/break-fixture.js';
import { at, put, sstFixture, today, type SstStaff } from './support/sst-fixture.js';

// Recordatorio de la pausa activa y rutina asignada (B53, paso 2): una vez por hora sugerida, solo
// a quien trabaja y no la ha hecho, nunca por correo, y cada persona lo puede apagar.

const scenario = new AccessScenario('recordatorio de pausas activas', 2_000);
const MINUTE = 60 * 1000;

const run = () => remindBreaks({ database: scenario.db, clock: scenario.clock });

/** Personas nombradas en los recordatorios de hoy, una lista por evento. */
async function reminded(): Promise<string[][]> {
  const events = await scenario.inTenant((tx) =>
    tx.outboxEvent.findMany({
      where: { eventType: 'sst.break.reminder', occurredAt: { gte: dayStart() } },
      orderBy: { occurredAt: 'asc' },
    }),
  );
  return events.map(({ payload }) => (payload as { recipients: string[] }).recipients);
}

function dayStart(): Date {
  return new Date(`${today(scenario)}T05:00:00Z`);
}

async function withReminder(f: SstStaff): Promise<void> {
  const body = programBody(today(scenario), { reminder: true });
  await scenario.post('/v1/sst/breaks/programs', f.sst.session, body).expect(201);
}

async function noticesOf(userId: string) {
  await seedNotificationTemplates(apiDatabase(), [scenario.tenant.id], scenario.clock);
  await publishTenantEvents(
    { database: apiDatabase(), clock: scenario.clock },
    scenario.tenant.id,
    scenario.clock.now(),
  );
  return scenario.inTenant(async (tx) => ({
    shown: await tx.notification.findMany({
      where: { userId, kind: { startsWith: 'sst_break' }, deletedAt: null },
    }),
    emails: await tx.notificationDelivery.findMany({
      where: { notification: { userId, kind: { startsWith: 'sst_break' } } },
    }),
  }));
}

it('avisa una vez por hora sugerida a quien falta, solo en la plataforma', async () => {
  await toBusinessDay(scenario, 9);
  const f = await sstFixture(scenario, 'recordatorio');
  await withReminder(f);
  breakOf(await record(scenario, f.worker));
  await run();
  expect(await reminded()).toEqual([]);

  // 10:02: la primera hora sugerida es a las 10:00.
  scenario.clock.advance(62 * MINUTE);
  await run();
  await run();
  const [first, ...rest] = await reminded();
  expect(rest).toEqual([]);
  expect(first).toContain(f.peer.id);
  expect(first).not.toContain(f.worker.id);

  const { shown, emails } = await noticesOf(f.peer.id);
  expect(shown).toHaveLength(1);
  expect(shown[0]?.link).toBe('/app/perfil/pausas-activas');
  expect(emails).toEqual([]);

  // 15:45: ya pasaron más de diez minutos de la segunda; no avisa tarde.
  scenario.clock.advance((5 * 60 + 43) * MINUTE);
  await run();
  expect(await reminded()).toHaveLength(1);
});

it('no avisa a quien está ausente ni a quien lo apagó', async () => {
  await toBusinessDay(scenario, 9, 30);
  const f = await sstFixture(scenario, 'recordatorio-apagado');
  await withReminder(f);
  await scenario.inTenant((tx) =>
    tx.hrLeaveRequest.create({
      data: {
        tenantId: scenario.tenant.id,
        employeeId: f.peerEmployeeId,
        type: 'PRUEBA',
        startsOn: fromCalendarDate(today(scenario)),
        endsOn: fromCalendarDate(today(scenario)),
        days: 1,
        status: 'approved',
        requestedBy: f.hr.id,
        decidedBy: f.hr.id,
        decidedAt: scenario.clock.now(),
        requestKey: uuidv7(),
      },
    }),
  );
  const off = { items: [{ kind: 'sst_break_reminder', email: false, in_app: false }] };
  await put(scenario, '/v1/me/notification-preferences', f.worker, off).expect(200);
  scenario.clock.advance(30 * MINUTE);
  await run();
  const [recipients = []] = await reminded();
  expect(recipients).not.toContain(f.peer.id);
  expect(recipients).toContain(f.worker.id);
  expect((await noticesOf(f.worker.id)).shown).toEqual([]);
});

it('la rutina asignada avisa a la persona sin decir qué prefiere evitar', async () => {
  await toBusinessDay(scenario, 11);
  const f = await sstFixture(scenario, 'rutina-asignada');
  await put(scenario, '/v1/sst/me/breaks/adjustment', f.worker, { avoid: ['MUSICA'] }).expect(204);
  const { id } = await scenario.inTenant((tx) =>
    tx.sstBreakAdjustment.findFirstOrThrow({ where: { employeeId: f.workerEmployeeId } }),
  );
  const body = { material_id: await publishedMaterial(scenario, f) };
  const path = `/v1/sst/breaks/adjustments/${id}/actions/assign`;
  await at(scenario, path, f.sst, 1, body).expect(204);
  const { shown, emails } = await noticesOf(f.worker.id);
  expect(shown.map(({ kind }) => kind)).toEqual(['sst_break_routine']);
  expect(emails).toHaveLength(1);
  expect(JSON.stringify(shown[0]?.body)).not.toMatch(/música|evitar/iu);
});
