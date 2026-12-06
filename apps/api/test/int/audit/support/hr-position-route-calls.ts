import { hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { bogotaToday } from '../../../../src/modules/core/index.js';
import { staffFixture } from '../../hr/support/people-fixture.js';
import { newPosition, registrationBody } from '../../hr/support/position-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Escrituras de la ficha del personal que ya trabaja y de los cargos (B51, E1).

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

function final(test: request.Test): PendingRequest {
  return { test };
}

async function employeeVersion(scenario: AccessScenario, id: string): Promise<number> {
  const row = await scenario.inTenant((tx) => tx.hrEmployee.findUniqueOrThrow({ where: { id } }));
  return row.version;
}

export const HR_POSITION_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/employees': async (scenario) => {
    const { hr } = await staffFixture(scenario, 'registro-auditoria');
    const positionId = await newPosition(scenario, 'Cargo de auditoría');
    const body = await registrationBody(scenario, positionId, {
      mode: 'invite',
      work_email: `${uuidv7()}@arza.test`,
    });
    return final(
      scenario.post('/v1/hr/employees', hr.session, body).set('Idempotency-Key', uuidv7()),
    );
  },
  'POST /v1/hr/employees/{id}/positions': async (scenario) => {
    const { hr, workerEmployeeId } = await staffFixture(scenario, 'cargo-auditoria');
    const positionId = await newPosition(scenario, 'Cargo adicional de auditoría');
    const version = await employeeVersion(scenario, workerEmployeeId);
    return final(
      scenario
        .post(`/v1/hr/employees/${workerEmployeeId}/positions`, hr.session, {
          position_id: positionId,
          kind: 'additional',
          starts_on: bogotaToday(scenario.clock.now()),
          reason: 'Apoyo temporal',
        })
        .set('If-Match', `"${String(version)}"`),
    );
  },
  'POST /v1/hr/employees/{id}/positions/{assignment}/actions/end': async (scenario) => {
    const { hr, workerEmployeeId } = await staffFixture(scenario, 'fin-cargo-auditoria');
    const positionId = await newPosition(scenario, 'Cargo que termina');
    const today = bogotaToday(scenario.clock.now());
    const created = await scenario
      .post(`/v1/hr/employees/${workerEmployeeId}/positions`, hr.session, {
        position_id: positionId,
        kind: 'additional',
        starts_on: today,
        reason: 'Apoyo temporal',
      })
      .set('If-Match', `"${String(await employeeVersion(scenario, workerEmployeeId))}"`);
    const { id } = hrCreatedResponseSchema.parse(created.body);
    return final(
      scenario
        .post(`/v1/hr/employees/${workerEmployeeId}/positions/${id}/actions/end`, hr.session, {
          ends_on: today,
          reason: 'Terminó el apoyo',
        })
        .set('If-Match', '"1"'),
    );
  },
  'POST /v1/hr/employees/{id}/position-review/actions/confirm': async (scenario) => {
    const { hr, workerEmployeeId } = await staffFixture(scenario, 'revision-auditoria');
    await scenario.inTenant((tx) =>
      tx.hrPositionReview.create({
        data: { tenantId: scenario.tenant.id, employeeId: workerEmployeeId },
      }),
    );
    return final(
      scenario
        .post(
          `/v1/hr/employees/${workerEmployeeId}/position-review/actions/confirm`,
          hr.session,
          {},
        )
        .set('If-Match', '"1"'),
    );
  },
};
