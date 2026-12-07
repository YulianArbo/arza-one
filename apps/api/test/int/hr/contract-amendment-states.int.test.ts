import { HIRING_SIGNATURE_DAYS } from '@arza/contracts';
import { expect, it } from 'vitest';

import { toCalendarDate } from '../../../src/modules/core/index.js';
import {
  AmendmentScenario,
  amendmentFixture,
  listed,
  prepared,
  today,
  type AmendmentContext,
} from './support/amendment-fixture.js';

// La modificación no cambia el contrato mientras espera el sello ni si la firma no se completa.
const scenario = new AmendmentScenario('estados de firma de otrosíes');
const IDLE = { signed: 0, closed: 0, applied: 0 };
const CLOSED = { ...IDLE, closed: 1 };
const DAY = 86_400_000;

async function employeeEmail(context: AmendmentContext): Promise<string> {
  const employee = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: context.staff.workerEmployeeId } }),
  );
  return employee.workEmail;
}

async function contractEnd(context: AmendmentContext): Promise<string | null> {
  const contract = await scenario.inTenant((tx) =>
    tx.hrContract.findFirstOrThrow({ where: { employeeId: context.staff.workerEmployeeId } }),
  );
  return contract.endsOn === null ? null : toCalendarDate(contract.endsOn);
}

async function workerActions(id: string): Promise<string[]> {
  const actions = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({
      where: {
        entityId: id,
        action: {
          in: [
            'hr.contract.amendment_signed',
            'hr.contract.amendment_apply',
            'hr.contract.amendment_close',
          ],
        },
      },
      select: { action: true },
    }),
  );
  return actions.map(({ action }) => action);
}

it('espera el PDF sellado incluso cuando las dos partes ya firmaron', async () => {
  const previous = today(scenario, 30);
  const context = await amendmentFixture(scenario, 'espera-sello', previous);
  const ends = today(scenario, 60);
  const id = await prepared(context, { kind: 'extension', new_ends_on: ends });
  const sign = `${context.path}/${id}/actions/sign`;
  const evidence = `${context.path}/${id}/evidence-link`;

  expect(await scenario.amendmentWork()).toEqual(IDLE);
  expect((await scenario.post(evidence, context.staff.hr.session)).status).toBe(404);
  await scenario.signatureWork();
  await scenario.clientSigns(await employeeEmail(context));
  const [directorView] = await listed(scenario, context, context.director);
  expect(directorView).toMatchObject({ my_turn: true, evidence_available: false });
  const signed = await scenario.post(sign, context.director.session, { accept: true });
  expect(signed.status, signed.text).toBe(204);

  expect(await scenario.amendmentWork()).toEqual(IDLE);
  expect(await contractEnd(context)).toBe(previous);
  expect(await listed(scenario, context, context.staff.worker)).toEqual([]);
  expect(await workerActions(id)).toEqual([]);

  await scenario.signatureWork();
  expect(await scenario.amendmentWork()).toEqual({ signed: 1, closed: 0, applied: 1 });
  expect(await contractEnd(context)).toBe(ends);
  expect((await scenario.post(evidence, context.director.session)).status).toBe(200);
});

it('cierra la prórroga rechazada, conserva el motivo y no cambia el contrato', async () => {
  const previous = today(scenario, 30);
  const context = await amendmentFixture(scenario, 'firma-rechazada', previous);
  const id = await prepared(context, { kind: 'extension', new_ends_on: today(scenario, 60) });
  await scenario.signatureWork();
  const ticket = await scenario.ticketFor(await employeeEmail(context));
  const reason = 'La fecha propuesta no coincide con lo acordado.';
  const rejected = await scenario.publicSign('reject', { ...ticket, reason });
  expect(rejected.status, rejected.text).toBe(204);

  expect(await scenario.amendmentWork()).toEqual(CLOSED);
  const [amendment] = await listed(scenario, context, context.staff.hr);
  expect(amendment).toMatchObject({ id, status: 'rejected', evidence_available: false });
  expect(amendment?.closed_reason).toContain(reason);
  expect(await contractEnd(context)).toBe(previous);
  expect(await listed(scenario, context, context.staff.worker)).toEqual([]);
  expect(await scenario.amendmentWork()).toEqual(IDLE);
  expect(await workerActions(id)).toEqual(['hr.contract.amendment_close']);
});

it('vence una prórroga sin firma y no aplica la nueva fecha', async () => {
  const previous = today(scenario, 30);
  const context = await amendmentFixture(scenario, 'firma-vencida', previous);
  const short = await context.prepare({ kind: 'extension', new_ends_on: previous });
  expect(short.status, short.text).toBe(422);
  const id = await prepared(context, { kind: 'extension', new_ends_on: today(scenario, 60) });

  scenario.clock.advance((HIRING_SIGNATURE_DAYS + 2) * DAY);
  expect((await scenario.signatureFollowUp()).expired).toBeGreaterThanOrEqual(1);
  expect(await scenario.amendmentWork()).toEqual(CLOSED);
  const hr = await scenario.refresh(context.staff.hr);
  const [amendment] = await listed(scenario, context, hr);
  expect(amendment).toMatchObject({ id, status: 'expired', applied_at: null });
  expect(amendment?.closed_reason).toContain('Venció el plazo para firmar');
  expect(await contractEnd(context)).toBe(previous);
  expect(await workerActions(id)).toEqual(['hr.contract.amendment_close']);
});
