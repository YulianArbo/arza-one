import { hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';

import { availableFile, staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Escrituras de los cambios de datos protegidos (B36; B51, E5.2): pedir el cambio con su soporte,
// decidirlo y abrir el soporte.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

const MINE = '/v1/hr/me/change-requests';

const changesOf = (staff: Staff) => `/v1/hr/employees/${staff.workerEmployeeId}/change-requests`;

/** La solicitud sin enviar: quien la llama decide cuándo. */
function nameChange(scenario: AccessScenario, staff: Staff, support: string): request.Test {
  return scenario.post(MINE, staff.worker.session, {
    value: { field: 'name', first_name: 'Nombre', last_name: 'Ficticio' },
    support_file_id: support,
    reason: 'Solicito actualizar mi nombre.',
  });
}

async function filedChange(scenario: AccessScenario, staff: Staff): Promise<string> {
  const support = await availableFile(scenario, staff.worker);
  return hrCreatedResponseSchema.parse((await nameChange(scenario, staff, support)).body).id;
}

export const HR_CHANGE_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/me/change-requests': async (scenario) => {
    const staff = await staffFixture(scenario, 'solicitud-auditoria');
    return { test: nameChange(scenario, staff, await availableFile(scenario, staff.worker)) };
  },
  'POST /v1/hr/employees/{id}/change-requests/{requestId}/actions/decide': async (scenario) => {
    const staff = await staffFixture(scenario, 'decision-auditoria');
    const id = await filedChange(scenario, staff);
    return {
      test: scenario
        .post(`${changesOf(staff)}/${id}/actions/decide`, staff.hr.session, {
          decision: 'resolved',
          response: 'Talento Humano verificó la solicitud.',
        })
        .set('If-Match', '"1"'),
    };
  },
  'POST /v1/hr/employees/{id}/change-requests/{requestId}/support-link': async (scenario) => {
    const staff = await staffFixture(scenario, 'soporte-cambio-auditoria');
    const id = await filedChange(scenario, staff);
    return { test: scenario.post(`${changesOf(staff)}/${id}/support-link`, staff.hr.session, {}) };
  },
};
