import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { availableFile, staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import { saveSection } from '../../hr/support/record-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Escrituras y consultas auditadas de la ficha del colaborador (B52).

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

async function studySaved(
  scenario: AccessScenario,
  label: string,
): Promise<{ readonly staff: Staff; readonly path: string }> {
  const staff = await staffFixture(scenario, label);
  const id = uuidv7();
  const study = {
    id,
    level: 'technical',
    title: 'Técnico ficticio',
    institution: 'Instituto ficticio',
    finished_on: '2015-12-01',
    support_file_id: await availableFile(scenario, staff.hr),
  };
  const change = { section: 'studies', data: [study] } as const;
  const saved = await saveSection(scenario, staff.hr, staff.workerEmployeeId, change);
  if (saved.status !== 204) throw new Error(saved.text);
  return { staff, path: `/v1/hr/employees/${staff.workerEmployeeId}/record/studies/${id}` };
}

export const HR_RECORD_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/employees/actions/search': async (scenario) => {
    const { hr } = await staffFixture(scenario, 'busqueda-auditoria');
    const body = { query: 'Persona Prueba' };
    return { test: scenario.post('/v1/hr/employees/actions/search', hr.session, body) };
  },
  'PUT /v1/hr/employees/{id}/record': async (scenario) => {
    const { hr, workerEmployeeId } = await staffFixture(scenario, 'ficha-auditoria');
    const change = { section: 'experience', data: [] } as const;
    return { test: saveSection(scenario, hr, workerEmployeeId, change) };
  },
  'POST /v1/hr/employees/{id}/record/{section}/{item}/actions/verify': async (scenario) => {
    const { staff, path } = await studySaved(scenario, 'verifica-auditoria');
    const body = { verified: true };
    const test = scenario.post(`${path}/actions/verify`, staff.hr.session, body);
    return { test: test.set('If-Match', '"1"') };
  },
  'POST /v1/hr/employees/{id}/record/{section}/{item}/download-link': async (scenario) => {
    const { staff, path } = await studySaved(scenario, 'soporte-ficha-auditoria');
    return { test: scenario.post(`${path}/download-link`, staff.hr.session) };
  },
};
