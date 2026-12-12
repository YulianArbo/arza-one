import { sstEmployeeSummarySchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { fromCalendarDate } from '../../../src/modules/core/index.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { examFor, sstFixture, today, type SstStaff } from './support/sst-fixture.js';

// Resumen de SST en la ficha (B51, E7.2, decisión 62): quien tiene `sst.read` ve riesgos, EPP,
// inducción de SST y próxima evaluación; el concepto y las restricciones solo con
// `sst.medical.read`, y esa consulta queda en la auditoría.

const scenario = new AccessScenario('resumen de SST en la ficha');
const MISSING = '01900000-0000-7000-8000-00000000dead';

function summaryPath(employeeId: string): string {
  return `/v1/sst/employees/${employeeId}/summary`;
}

async function inductionFor(f: SstStaff): Promise<void> {
  await scenario.inTenant((tx) =>
    tx.hrOnboardingTask.create({
      data: {
        tenantId: scenario.tenant.id,
        employeeId: f.workerEmployeeId,
        kind: 'sst_induction',
        task: 'Inducción en seguridad y salud en el trabajo',
        dueOn: fromCalendarDate(today(scenario)),
      },
    }),
  );
}

async function medicalReads(examId: string): Promise<number> {
  return scenario.inTenant((tx) =>
    tx.auditEvent.count({ where: { entityId: examId, action: 'sst.medical.read' } }),
  );
}

it('Talento Humano ve el resumen sin el concepto ni las restricciones', async () => {
  const f = await sstFixture(scenario, 'resumen-th');
  const examId = await examFor(scenario, f);
  await inductionFor(f);
  const response = await scenario.post(summaryPath(f.workerEmployeeId), f.hr.session);
  expect(response.status, response.text).toBe(200);
  const summary = sstEmployeeSummarySchema.parse(response.body);
  expect(summary.induction).toEqual({
    due_on: today(scenario),
    done_on: null,
    has_support: false,
  });
  expect(summary.medical).toMatchObject({
    last_exam_on: today(scenario),
    concept: null,
    restrictions: null,
  });
  expect(await medicalReads(examId)).toBe(0);
});

it('SST ve el concepto y las restricciones, y la consulta queda registrada', async () => {
  const f = await sstFixture(scenario, 'resumen-sst');
  const examId = await examFor(scenario, f);
  const response = await scenario.post(summaryPath(f.workerEmployeeId), f.sst.session);
  expect(response.status, response.text).toBe(200);
  const summary = sstEmployeeSummarySchema.parse(response.body);
  expect(summary.medical).toMatchObject({
    concept: 'fit_with_restrictions',
    restrictions: 'Evitar levantar más de 10 kilos.',
  });
  expect(summary.induction).toBeNull();
  expect(await medicalReads(examId)).toBe(1);
});

it('sin evaluaciones el resumen no trae datos médicos', async () => {
  const f = await sstFixture(scenario, 'resumen-vacio');
  const response = await scenario.post(summaryPath(f.workerEmployeeId), f.sst.session);
  expect(response.status, response.text).toBe(200);
  expect(sstEmployeeSummarySchema.parse(response.body).medical).toBeNull();
});

it('lo niega sin permiso de SST y no muestra fichas ajenas ni inexistentes', async () => {
  const f = await sstFixture(scenario, 'resumen-bordes');
  expect((await scenario.post(summaryPath(f.workerEmployeeId), f.peer.session)).status).toBe(403);
  expect((await scenario.post(summaryPath(MISSING), f.sst.session)).status).toBe(404);
  const stranger = await scenario.person('resumen-ajeno', ['SST'], {
    tenantId: scenario.otherTenant.id,
  });
  const foreign = await scenario.post(summaryPath(f.workerEmployeeId), stranger.session);
  expect(foreign.status).toBe(404);
});
