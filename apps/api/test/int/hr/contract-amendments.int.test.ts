import { expect, it } from 'vitest';

import { fromCalendarDate, toCalendarDate } from '../../../src/modules/core/index.js';
import { excelOf } from '../support/excel-steps.js';
import {
  AmendmentScenario,
  amendmentFixture,
  listed,
  prepared,
  signedByAll,
  today,
  type AmendmentContext,
} from './support/amendment-fixture.js';

// B51, E4.2: prórrogas y otrosíes del contrato laboral (decisiones 20 a 22 y 28 a 32). Firman el
// colaborador y la Dirección; firmados, el worker aplica el cambio en su fecha. Datos ficticios.

const scenario = new AmendmentScenario('prórrogas y otrosíes');

async function audits(entityId: string): Promise<string[]> {
  const rows = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId }, orderBy: { occurredAt: 'asc' } }),
  );
  return rows.map(({ action }) => action);
}

/** El colaborador ve sus modificaciones firmadas y su PDF, pero no el certificado. */
async function ownView(context: AmendmentContext, id: string): Promise<void> {
  const { worker, hr } = context.staff;
  expect(await listed(scenario, context, worker)).toHaveLength(1);
  const pdf = await scenario.post(`${context.path}/${id}/download-link`, worker.session);
  expect(pdf.status, pdf.text).toBe(200);
  const evidence = await scenario.post(`${context.path}/${id}/evidence-link`, worker.session);
  expect(evidence.status).toBe(403);
  const forHr = await scenario.post(`${context.path}/${id}/evidence-link`, hr.session);
  expect(forHr.status, forHr.text).toBe(200);
}

it('la prórroga firmada por todos cambia la terminación del contrato', async () => {
  const until = today(scenario, 30);
  const context = await amendmentFixture(scenario, 'prorroga', until);
  const id = await prepared(context, { kind: 'extension', new_ends_on: today(scenario, 400) });
  const [sent] = await listed(scenario, context, context.staff.hr);
  expect(sent?.status).toBe('in_signature');
  expect(sent?.code).toMatch(/^OTR-/u);
  expect(sent?.signers).toHaveLength(2);
  expect(await listed(scenario, context, context.staff.worker)).toHaveLength(0);
  const envelope = await scenario.inTenant((tx) =>
    tx.sigEnvelope.findFirstOrThrow({ where: { sourceId: id } }),
  );
  expect(envelope.documentCode).toBe(sent?.code);
  await signedByAll(scenario, context, id);
  expect(await scenario.amendmentWork()).toEqual({ signed: 1, closed: 0, applied: 1 });
  const contract = await scenario.inTenant((tx) =>
    tx.hrContract.findFirstOrThrow({ where: { employeeId: context.staff.workerEmployeeId } }),
  );
  expect(toCalendarDate(contract.endsOn ?? new Date(0))).toBe(today(scenario, 400));
  const [applied] = await listed(scenario, context, context.staff.hr);
  expect(applied).toMatchObject({ status: 'applied', previous_terms: { ends_on: until } });
  await ownView(context, id);
  const report = await excelOf(
    scenario.post('/v1/reports/labor-contracts/export', context.staff.hr.session, {}),
  );
  expect(report.rows.find((row) => row.includes(sent?.code ?? ''))).toEqual(
    expect.arrayContaining(['Prórroga', 'Aplicada']),
  );
  expect(await audits(id)).toEqual(
    expect.arrayContaining([
      'hr.contract.amendment_prepare',
      'hr.contract.amendment_signed',
      'hr.contract.amendment_apply',
    ]),
  );
  expect(await scenario.amendmentWork()).toEqual({ signed: 0, closed: 0, applied: 0 });
});

/** Cargo nuevo que depende del mismo jefe, para el otrosí de cargo y salario. */
async function newPosition(context: AmendmentContext): Promise<string> {
  return scenario.inTenant(async (tx) => {
    const current = await tx.hrEmployee.findUniqueOrThrow({
      where: { id: context.staff.workerEmployeeId },
      include: { positions: true },
    });
    const position = await tx.position.findUniqueOrThrow({ where: { id: current.positionId } });
    const created = await tx.position.create({
      data: {
        tenantId: scenario.tenant.id,
        orgUnitId: position.orgUnitId,
        name: 'Analista sénior de prueba',
        reportsToId: position.reportsToId,
      },
    });
    return created.id;
  });
}

it('el otrosí de cargo y salario espera su fecha y luego cambia cargo, cuenta y salario', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-cargo');
  const positionId = await newPosition(context);
  const change = {
    kind: 'position_salary' as const,
    effective_on: today(scenario, 5),
    position_id: positionId,
    salary_band: 'BANDA_2',
    salary: '4200000',
  };
  const id = await prepared(context, change);
  await signedByAll(scenario, context, id);
  expect(await scenario.amendmentWork()).toEqual({ signed: 1, closed: 0, applied: 0 });
  await scenario.inTenant((tx) =>
    tx.hrContractAmendment.update({
      where: { id },
      data: { effectiveOn: fromCalendarDate(today(scenario)) },
    }),
  );
  expect(await scenario.amendmentWork()).toEqual({ signed: 0, closed: 0, applied: 1 });
  const after = await scenario.inTenant(async (tx) => ({
    employee: await tx.hrEmployee.findUniqueOrThrow({
      where: { id: context.staff.workerEmployeeId },
      include: { contracts: true, positions: true },
    }),
    account: await tx.user.findUniqueOrThrow({ where: { id: context.staff.worker.id } }),
  }));
  expect(after.employee.positionId).toBe(positionId);
  expect(after.account.positionId).toBe(positionId);
  expect(after.employee.contracts[0]?.salary.toFixed(2)).toBe('4200000.00');
  expect(after.employee.positions.filter(({ endsOn }) => endsOn === null)).toHaveLength(1);
  const [applied] = await listed(scenario, context, context.staff.hr);
  expect(applied?.previous_terms?.salary).toBe('3500000.00');
});

it('el otrosí de modalidad cambia la modalidad de trabajo', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-modalidad');
  const same = await context.prepare({
    kind: 'work_mode',
    effective_on: today(scenario),
    work_mode: 'on_site',
  });
  expect(same.status).toBe(422);
  const id = await prepared(context, {
    kind: 'work_mode',
    effective_on: today(scenario),
    work_mode: 'telework',
  });
  await signedByAll(scenario, context, id);
  await scenario.amendmentWork();
  const employee = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: context.staff.workerEmployeeId } }),
  );
  expect(employee.workMode).toBe('telework');
});

it('aplica las reglas: término fijo, una abierta, fechas y anulación con su versión', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-reglas');
  const extension = await context.prepare({ kind: 'extension', new_ends_on: today(scenario, 90) });
  expect(extension.status).toBe(409);
  const past = await context.prepare({
    kind: 'work_mode',
    effective_on: today(scenario, -1),
    work_mode: 'remote',
  });
  expect(past.status).toBe(422);
  const change = {
    kind: 'work_mode' as const,
    effective_on: today(scenario),
    work_mode: 'home' as const,
  };
  const key = crypto.randomUUID();
  const first = await context.prepare(change, key);
  expect(first.status, first.text).toBe(201);
  expect((await context.prepare(change, key)).body).toEqual(first.body);
  expect((await context.prepare(change)).status).toBe(409);
  const [row] = await listed(scenario, context, context.staff.hr);
  const cancel = `${context.path}/${row?.id ?? ''}/actions/cancel`;
  const stale = await scenario
    .post(cancel, context.staff.hr.session, { reason: 'Se corrige el documento.' })
    .set('If-Match', '"9"');
  expect(stale.status).toBe(409);
  const done = await scenario
    .post(cancel, context.staff.hr.session, { reason: 'Se corrige el documento.' })
    .set('If-Match', `"${String(row?.version)}"`);
  expect(done.status, done.text).toBe(204);
  expect((await listed(scenario, context, context.staff.hr))[0]?.status).toBe('cancelled');
  expect(await audits(row?.id ?? '')).toContain('hr.contract.amendment_cancel');
  expect((await context.prepare(change)).status).toBe(201);
});

it('niega a quien no gestiona y a otra empresa', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-permisos', today(scenario, 60));
  const body = { kind: 'extension' as const, new_ends_on: today(scenario, 200) };
  const byWorker = await scenario
    .post(context.path, context.staff.worker.session, {
      change: body,
      file_id: crypto.randomUUID(),
      company_signer_id: context.director.id,
      message: null,
    })
    .set('Idempotency-Key', crypto.randomUUID());
  expect(byWorker.status).toBe(403);
  const id = await prepared(context, body);
  const bySomeoneElse = await scenario.post(
    `${context.path}/${id}/actions/sign`,
    context.staff.hr.session,
    {
      accept: true,
    },
  );
  expect(bySomeoneElse.status).toBe(404);
  const outsider = await scenario.person('otrosi-otra-th', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await scenario.get(context.path, outsider.session)).status).toBe(404);
  const peer = await scenario.get(
    `/v1/hr/employees/${context.staff.peerEmployeeId}/contract/amendments`,
    context.staff.worker.session,
  );
  expect(peer.status).toBe(404);
});
