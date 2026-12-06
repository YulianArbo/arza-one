import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { addDays, bogotaToday } from '../../../../src/modules/core/index.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { contactNoticeId } from '../../party/support/party-scenario.js';

// Ficha del personal que ya trabaja y cargos (B51, E1): cargos del organigrama y el cuerpo del
// registro con datos ficticios.

/** Texto publicado de la autorización del colaborador. */
async function employeeNotice(scenario: AccessScenario): Promise<string> {
  const tenantId = scenario.tenant.id;
  await contactNoticeId(scenario, tenantId);
  const notice = await scenario.db.withTenant({ tenantId, userId: null }, (tx) =>
    tx.privacyNotice.findFirstOrThrow({
      where: { key: 'authorization_employee', status: 'published' },
    }),
  );
  return notice.id;
}

/** Un cargo nuevo, en su propia área, que reporta al cargo dado. */
export async function newPosition(
  scenario: AccessScenario,
  name: string,
  reportsToId: string | null = null,
): Promise<string> {
  const tenantId = scenario.tenant.id;
  return scenario.inTenant(async (tx) => {
    const unit = await tx.orgUnit.create({
      data: { tenantId, code: `CG${uuidv7().slice(-8).toUpperCase()}`, name, kind: 'area' },
    });
    const position = await tx.position.create({
      data: { tenantId, orgUnitId: unit.id, name, reportsToId },
    });
    return position.id;
  });
}

/** Cuerpo del registro de una persona ficticia que ingresó hace más de dos años. */
export async function registrationBody(
  scenario: AccessScenario,
  positionId: string,
  account: object,
  contractFileId: string | null = null,
): Promise<Record<string, unknown>> {
  const suffix = uuidv7().slice(-10).toUpperCase();
  const today = bogotaToday(scenario.clock.now());
  return {
    person: {
      first_name: 'Rosa',
      last_name: 'Ficticia',
      id_type: 'CC',
      id_number: suffix,
      email: `${suffix.toLowerCase()}@colaboradora.test`,
      phone: null,
    },
    consent: {
      notice_id: await employeeNotice(scenario),
      accepted: true,
      purposes: ['EMPLOYMENT'],
      channel: 'written',
      granted_on: today,
    },
    position_id: positionId,
    hire_date: addDays(today, -800),
    contract_type: 'indefinite',
    ends_on: null,
    work_mode: 'on_site',
    salary_band: 'BANDA_2',
    salary: '3200000',
    contract_file_id: contractFileId,
    account,
  };
}

/** Registra la ficha con la llave de la operación. */
export function registerEmployee(
  scenario: AccessScenario,
  person: Person,
  body: object,
  key: string = crypto.randomUUID(),
): request.Test {
  return scenario.post('/v1/hr/employees', person.session, body).set('Idempotency-Key', key);
}

export function positionHistory(
  scenario: AccessScenario,
  person: Person,
  employeeId: string,
): request.Test {
  return scenario.get(`/v1/hr/employees/${employeeId}/positions`, person.session);
}

export interface AssignBody {
  readonly position_id: string;
  readonly kind: string;
  readonly starts_on: string;
  readonly reason: string;
}

/** Asigna un cargo con la versión vigente de la ficha. */
export async function assignPosition(
  scenario: AccessScenario,
  person: Person,
  employeeId: string,
  body: AssignBody,
): Promise<request.Response> {
  const row = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: employeeId } }),
  );
  return scenario
    .post(`/v1/hr/employees/${employeeId}/positions`, person.session, body)
    .set('If-Match', `"${String(row.version)}"`);
}
