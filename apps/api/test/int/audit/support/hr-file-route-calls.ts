import type request from 'supertest';

import { putVersioned } from '../../fin/support/ledger-steps.js';
import { availableFile, staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Escrituras de la historia laboral según RE-GTH-002 (B51, E3).

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

function final(test: request.Test): PendingRequest {
  return { test };
}

const fileOf = (staff: Staff) => `/v1/hr/employees/${staff.workerEmployeeId}/file`;

/** Talento Humano adjunta el soporte del RUT: el ítem queda recibido en su versión 2. */
async function attachedRut(scenario: AccessScenario, label: string): Promise<Staff> {
  const staff = await staffFixture(scenario, label);
  const fileId = await availableFile(scenario, staff.hr);
  const attached = await scenario
    .post(`${fileOf(staff)}/rut/supports`, staff.hr.session, { file_id: fileId })
    .set('If-Match', '"1"');
  if (attached.status !== 204) throw new Error(attached.text);
  return staff;
}

/** El colaborador sube su soporte del RUT: queda por revisar en su versión 2. */
async function submittedRut(scenario: AccessScenario, label: string): Promise<Staff> {
  const staff = await staffFixture(scenario, label);
  const fileId = await availableFile(scenario, staff.worker);
  const sent = await scenario
    .post('/v1/hr/me/file/rut/supports', staff.worker.session, { file_id: fileId })
    .set('If-Match', '"1"');
  if (sent.status !== 204) throw new Error(sent.text);
  return staff;
}

export const HR_FILE_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/employees/{id}/file/{item}/supports': async (scenario) => {
    const staff = await staffFixture(scenario, 'adjunto-auditoria');
    const fileId = await availableFile(scenario, staff.hr);
    return final(
      scenario
        .post(`${fileOf(staff)}/nda/supports`, staff.hr.session, { file_id: fileId })
        .set('If-Match', '"1"'),
    );
  },
  'POST /v1/hr/employees/{id}/file/{item}/actions/review': async (scenario) => {
    const staff = await submittedRut(scenario, 'revision-soporte-auditoria');
    return final(
      scenario
        .post(`${fileOf(staff)}/rut/actions/review`, staff.hr.session, { decision: 'received' })
        .set('If-Match', '"2"'),
    );
  },
  'POST /v1/hr/employees/{id}/file/{item}/actions/withdraw': async (scenario) => {
    const staff = await attachedRut(scenario, 'retiro-soporte-auditoria');
    return final(
      scenario
        .post(`${fileOf(staff)}/rut/actions/withdraw`, staff.hr.session, {
          reason: 'Se adjuntó un documento equivocado',
        })
        .set('If-Match', '"2"'),
    );
  },
  'POST /v1/hr/employees/{id}/file/supports/{supportId}/download-link': async (scenario) => {
    const staff = await attachedRut(scenario, 'version-soporte-auditoria');
    const support = await scenario.inTenant((tx) =>
      tx.hrFileSupport.findFirstOrThrow({ where: { employeeId: staff.workerEmployeeId } }),
    );
    return final(
      scenario.post(`${fileOf(staff)}/supports/${support.id}/download-link`, staff.hr.session),
    );
  },
  'POST /v1/hr/me/file/uploads': async (scenario) => {
    const staff = await staffFixture(scenario, 'mi-subida-auditoria');
    return final(
      scenario.post('/v1/hr/me/file/uploads', staff.worker.session, {
        file_name: 'rut.pdf',
        mime_type: 'application/pdf',
        size_bytes: 2048,
      }),
    );
  },
  'POST /v1/hr/me/file/{item}/supports': async (scenario) => {
    const staff = await staffFixture(scenario, 'mi-soporte-auditoria');
    const fileId = await availableFile(scenario, staff.worker);
    return final(
      scenario
        .post('/v1/hr/me/file/resume/supports', staff.worker.session, { file_id: fileId })
        .set('If-Match', '"1"'),
    );
  },
  'POST /v1/hr/me/file/{item}/download-link': async (scenario) => {
    const staff = await submittedRut(scenario, 'abrir-mi-soporte-auditoria');
    return final(scenario.post('/v1/hr/me/file/rut/download-link', staff.worker.session));
  },
  'PUT /v1/hr/positions/{id}/file-requirements': async (scenario) => {
    const staff = await staffFixture(scenario, 'soportes-cargo-auditoria');
    const employee = await scenario.inTenant((tx) =>
      tx.hrEmployee.findUniqueOrThrow({ where: { id: staff.workerEmployeeId } }),
    );
    return final(
      putVersioned(
        scenario,
        `/v1/hr/positions/${employee.positionId}/file-requirements`,
        staff.hr,
        {
          not_applicable: [{ item: 'rut', justification: 'El cargo no exige RUT' }],
          additional: ['TARJETA_PROFESIONAL'],
        },
        1,
      ),
    );
  },
};
