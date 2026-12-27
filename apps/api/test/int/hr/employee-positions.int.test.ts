import {
  hrCreatedResponseSchema,
  pendingPositionReviewListResponseSchema,
  positionHistoryResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday } from '../../../src/modules/core/index.js';
import { closeAssignmentsOnTermination } from '../../../src/modules/hr/application/position-records.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { staffFixture, weekdayAfter, type Staff } from './support/people-fixture.js';
import {
  assignPosition,
  newPosition as positionIn,
  positionHistory,
  type AssignBody,
} from './support/position-fixture.js';

// B51, E1: cargos con historial. La ficha manda sobre el cargo de la cuenta; los flujos de
// aprobación siguen al cargo principal vigente y los adicionales no cambian el jefe.

const scenario = new AccessScenario('cargos del colaborador');

function newPosition(name: string, reportsToId: string | null = null): Promise<string> {
  return positionIn(scenario, name, reportsToId);
}

function assign(person: Person, employeeId: string, body: AssignBody) {
  return assignPosition(scenario, person, employeeId, body);
}

async function historyOf(person: Person, employeeId: string) {
  return positionHistoryResponseSchema.parse(
    (await positionHistory(scenario, person, employeeId)).body,
  );
}

function today(): string {
  return bogotaToday(scenario.clock.now());
}

/** La solicitud de vacaciones del colaborador la aprueba el jefe de su cargo principal vigente. */
async function expectApprover(staff: Staff, approver: Person, other: Person): Promise<void> {
  const starts = weekdayAfter(scenario, 20);
  const leave = await scenario
    .post('/v1/hr/me/leave-requests', staff.worker.session, {
      type: 'VACACIONES',
      starts_on: starts,
      ends_on: addDays(starts, 6),
    })
    .set('Idempotency-Key', uuidv7());
  expect(leave.status, leave.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(leave.body);
  const path = `/v1/hr/leave-requests/${id}/actions/approve`;
  const approve = (person: Person) =>
    scenario.post(path, person.session, {}).set('If-Match', '"1"');
  expect((await approve(other)).status).toBe(403);
  const approved = await approve(approver);
  expect(approved.status, approved.text).toBe(204);
}

it('el nuevo cargo principal cierra el anterior, pasa a la cuenta y cambia quién aprueba', async () => {
  const staff = await staffFixture(scenario, 'principal');
  const leadPosition = await newPosition('Líder de proyectos');
  const memberPosition = await newPosition('Analista de proyectos', leadPosition);
  const primary = (position_id: string) => ({
    position_id,
    kind: 'primary',
    starts_on: today(),
    reason: 'Reorganización del área',
  });
  const lead = await assign(staff.hr, staff.peerEmployeeId, primary(leadPosition));
  expect(lead.status, lead.text).toBe(201);
  const moved = await assign(staff.hr, staff.workerEmployeeId, primary(memberPosition));
  expect(moved.status, moved.text).toBe(201);
  const account = await scenario.inTenant((tx) =>
    tx.user.findUniqueOrThrow({ where: { id: staff.worker.id } }),
  );
  expect(account).toMatchObject({ positionId: memberPosition, positionManaged: true });
  await expectApprover(staff, staff.peer, staff.boss);

  const second = await assign(staff.hr, staff.workerEmployeeId, primary(leadPosition));
  expect(second.status).toBe(422);
  const listed = await historyOf(staff.hr, staff.workerEmployeeId);
  expect(listed.data.map(({ kind, current }) => [kind, current])).toEqual([['primary', true]]);
});

it('un cargo adicional no cambia el jefe y se termina con fecha y motivo', async () => {
  const staff = await staffFixture(scenario, 'adicional');
  const extra = await newPosition('Brigadista');
  const body = { position_id: extra, kind: 'additional', starts_on: today(), reason: 'Brigada' };
  const created = await assign(staff.hr, staff.workerEmployeeId, body);
  expect(created.status, created.text).toBe(201);
  expect((await assign(staff.hr, staff.workerEmployeeId, body)).status).toBe(409);
  const { id } = hrCreatedResponseSchema.parse(created.body);
  const account = await scenario.inTenant((tx) =>
    tx.user.findUniqueOrThrow({ where: { id: staff.worker.id } }),
  );
  expect(account.positionId).not.toBe(extra);

  const endPath = `/v1/hr/employees/${staff.workerEmployeeId}/positions/${id}/actions/end`;
  const end = (version: number) =>
    scenario
      .post(endPath, staff.hr.session, { ends_on: today(), reason: 'Fin de la brigada' })
      .set('If-Match', `"${String(version)}"`);
  expect((await end(9)).status).toBe(409);
  expect((await end(1)).status).toBe(204);
  expect((await end(2)).status).toBe(409);
  const listed = await historyOf(staff.hr, staff.workerEmployeeId);
  expect(listed.data.find((row) => row.id === id)).toMatchObject({
    ends_on: today(),
    end_reason: 'Fin de la brigada',
  });
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({
      where: { entityId: staff.workerEmployeeId, action: { startsWith: 'hr.position.' } },
    }),
  );
  const actions = audit.map(({ action }) => action).sort();
  expect(actions).toEqual(['hr.position.assign', 'hr.position.end']);
});

it('rechaza fechas fuera de la vinculación, cargos inexistentes y terminar el principal', async () => {
  const staff = await staffFixture(scenario, 'cargo-rechazado');
  const extra = await newPosition('Brigadista de apoyo');
  const id = staff.workerEmployeeId;
  const body = { position_id: extra, kind: 'additional', starts_on: today(), reason: 'Apoyo' };
  const statusOf = async (changes: object, employeeId = id) =>
    (await assign(staff.hr, employeeId, { ...body, ...changes })).status;
  expect(await statusOf({ starts_on: addDays(today(), 1) })).toBe(422);
  expect(await statusOf({ starts_on: '2000-01-01' })).toBe(422);
  expect(await statusOf({ position_id: uuidv7() })).toBe(422);
  const primary = { position_id: extra, kind: 'primary', starts_on: today(), reason: 'Traslado' };
  const moved = await assign(staff.hr, id, primary);
  expect(moved.status, moved.text).toBe(201);
  const end = (assignmentId: string, endsOn = today()) =>
    scenario
      .post(`/v1/hr/employees/${id}/positions/${assignmentId}/actions/end`, staff.hr.session, {
        ends_on: endsOn,
        reason: 'Prueba',
      })
      .set('If-Match', '"1"');
  expect((await end(hrCreatedResponseSchema.parse(moved.body).id)).status).toBe(409);
  expect((await end(uuidv7())).status).toBe(404);
  const other = await assign(staff.hr, id, { ...body, position_id: await newPosition('Apoyo') });
  const { id: additional } = hrCreatedResponseSchema.parse(other.body);
  expect((await end(additional, addDays(today(), 1))).status).toBe(422);
  expect((await end(additional, addDays(today(), -1))).status).toBe(422);
});

it('Talento Humano confirma el cargo que la migración dejó por revisar', async () => {
  const staff = await staffFixture(scenario, 'revision');
  const old = await newPosition('Cargo de la cuenta');
  const employeeId = staff.workerEmployeeId;
  await scenario.inTenant((tx) =>
    tx.hrPositionReview.create({
      data: { tenantId: scenario.tenant.id, employeeId, accountPositionId: old },
    }),
  );
  const pending = pendingPositionReviewListResponseSchema.parse(
    (await scenario.get('/v1/hr/position-reviews', staff.hr.session)).body,
  );
  expect(pending.data.map(({ employee }) => employee.id)).toContain(employeeId);
  expect((await historyOf(staff.hr, employeeId)).review?.account_position?.id).toBe(old);
  const path = `/v1/hr/employees/${employeeId}/position-review/actions/confirm`;
  const confirm = () => scenario.post(path, staff.hr.session, {}).set('If-Match', '"1"');
  const confirmed = await confirm();
  expect(confirmed.status, confirmed.text).toBe(204);
  expect((await confirm()).status).toBe(404);
  expect((await historyOf(staff.hr, employeeId)).review).toBeNull();
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.count({ where: { entityId: employeeId, action: 'hr.position.review_confirm' } }),
  );
  expect(audit).toBe(1);
});

it('al retiro los cargos vigentes terminan y la cuenta vuelve a Usuarios', async () => {
  const staff = await staffFixture(scenario, 'retiro');
  const extra = await newPosition('Comité de convivencia');
  const created = await assign(staff.hr, staff.workerEmployeeId, {
    position_id: extra,
    kind: 'primary',
    starts_on: today(),
    reason: 'Cambio de cargo',
  });
  expect(created.status, created.text).toBe(201);
  const actor = { tenantId: scenario.tenant.id, userId: staff.hr.id, at: scenario.clock.now() };
  await scenario.inTenant((tx) =>
    closeAssignmentsOnTermination(
      tx,
      { ...actor, meta: null },
      { id: staff.workerEmployeeId, userId: staff.worker.id },
      addDays(today(), -3),
    ),
  );
  const stored = await scenario.inTenant(async (tx) => ({
    open: await tx.hrPositionAssignment.count({
      where: { employeeId: staff.workerEmployeeId, endsOn: null },
    }),
    account: await tx.user.findUniqueOrThrow({ where: { id: staff.worker.id } }),
  }));
  expect(stored.open).toBe(0);
  expect(stored.account.positionManaged).toBe(false);
});
