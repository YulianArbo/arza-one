import { downloadLinkResponseSchema } from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { bogotaToday, fromCalendarDate } from '../../../src/modules/core/index.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { pendingEmployee } from './support/employee-fixture.js';
import { availableFile, staffFixture } from './support/people-fixture.js';

// Soporte de las tareas de inducción (B51, E7.2, decisión 61): obligatorio en la inducción
// institucional y en la de SST, opcional en las demás; solo un archivo propio que el antivirus
// dejó disponible. Talento Humano lo abre con un enlace de corta duración.

const scenario = new AccessScenario('soporte de la inducción');
const MISSING = '01900000-0000-7000-8000-00000000dead';

function today(): string {
  return bogotaToday(scenario.clock.now());
}

function complete(person: Person, path: string, body: object, version = 1) {
  return scenario.post(path, person.session, body).set('If-Match', `"${String(version)}"`);
}

async function scanningFile(owner: Person): Promise<string> {
  const tenantId = scenario.tenant.id;
  const file = await scenario.db.withTenant({ tenantId, userId: owner.id }, (tx) =>
    tx.file.create({
      data: {
        tenantId,
        storageKey: `${tenantId}/${uuidv7()}`,
        fileName: 'soporte.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        scanStatus: 'scanning',
      },
    }),
  );
  return file.id;
}

it('la inducción institucional exige un soporte propio y disponible', async () => {
  const recruiter = await scenario.person('soporte-th', ['TALENTO_HUMANO']);
  const other = await scenario.person('soporte-otro', ['TALENTO_HUMANO']);
  const { id, taskId } = await pendingEmployee(scenario, { contract: false });
  const path = `/v1/hr/employees/${id}/onboarding/${taskId}/actions/complete`;
  const without = await complete(recruiter, path, { done_on: today() });
  expect(without.status).toBe(422);
  expect(without.text).toContain('Adjunte el soporte de la inducción');
  const foreign = await availableFile(scenario, other);
  const scanning = await scanningFile(recruiter);
  for (const file of [foreign, scanning, MISSING]) {
    const rejected = await complete(recruiter, path, { done_on: today(), support_file_id: file });
    expect(rejected.status).toBe(422);
  }
  const support = await availableFile(scenario, recruiter);
  const done = await complete(recruiter, path, { done_on: today(), support_file_id: support });
  expect(done.status, done.text).toBe(204);
  const stored = await scenario.inTenant((tx) =>
    tx.hrOnboardingTask.findUniqueOrThrow({ where: { id: taskId } }),
  );
  expect(stored.supportFileId).toBe(support);
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({
      where: { entityId: id, action: 'hr.onboarding.complete' },
    }),
  );
  expect(audit.changes).toMatchObject({ with_support: true });
});

it('Talento Humano abre el soporte; nadie más y nunca el de otra empresa', async () => {
  const recruiter = await scenario.person('abrir-th', ['TALENTO_HUMANO']);
  const worker = await scenario.person('abrir-colaborador', ['COLABORADOR']);
  const { id, taskId } = await pendingEmployee(scenario, { contract: false });
  const link = `/v1/hr/employees/${id}/onboarding/${taskId}/support/download-link`;
  expect((await scenario.post(link, recruiter.session)).status).toBe(404);
  const support = await availableFile(scenario, recruiter);
  const path = `/v1/hr/employees/${id}/onboarding/${taskId}/actions/complete`;
  await complete(recruiter, path, { done_on: today(), support_file_id: support });
  const opened = await scenario.post(link, recruiter.session);
  expect(opened.status, opened.text).toBe(200);
  expect(downloadLinkResponseSchema.parse(opened.body).url).toContain('/downloads/');
  expect((await scenario.post(link, worker.session)).status).toBe(403);
  const stranger = await scenario.person('abrir-ajeno', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await scenario.post(link, stranger.session)).status).toBe(404);
});

it('el entrenamiento en el cargo se completa sin soporte', async () => {
  const recruiter = await scenario.person('sin-soporte-th', ['TALENTO_HUMANO']);
  const { id } = await pendingEmployee(scenario, { contract: false });
  const task = await scenario.inTenant((tx) =>
    tx.hrOnboardingTask.create({
      data: {
        tenantId: scenario.tenant.id,
        employeeId: id,
        kind: 'job_training',
        task: 'Entrenamiento en el cargo',
        dueOn: fromCalendarDate(today()),
      },
    }),
  );
  const path = `/v1/hr/employees/${id}/onboarding/${task.id}/actions/complete`;
  const done = await complete(recruiter, path, { done_on: today() });
  expect(done.status, done.text).toBe(204);
});

it('el responsable de la inducción de SST la marca hecha desde Mis tareas con su soporte', async () => {
  const staff = await staffFixture(scenario, 'soporte-sst');
  const task = await scenario.inTenant((tx) =>
    tx.hrOnboardingTask.create({
      data: {
        tenantId: scenario.tenant.id,
        employeeId: staff.workerEmployeeId,
        kind: 'sst_induction',
        task: 'Inducción en seguridad y salud en el trabajo',
        responsibleId: staff.boss.id,
        dueOn: fromCalendarDate(today()),
      },
    }),
  );
  const path = `/v1/hr/me/tasks/onboarding/${task.id}/actions/complete`;
  expect((await complete(staff.boss, path, { done_on: today() })).status).toBe(422);
  const foreign = await availableFile(scenario, staff.hr);
  const rejected = await complete(staff.boss, path, {
    done_on: today(),
    support_file_id: foreign,
  });
  expect(rejected.status).toBe(422);
  const support = await availableFile(scenario, staff.boss);
  const done = await complete(staff.boss, path, { done_on: today(), support_file_id: support });
  expect(done.status, done.text).toBe(204);
});
