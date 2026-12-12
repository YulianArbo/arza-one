import {
  contractAmendmentCreatedSchema,
  contractAmendmentListResponseSchema,
  type ContractAmendment,
  type ContractAmendmentChange,
} from '@arza/contracts';
import type request from 'supertest';
import { expect } from 'vitest';

import { addDays, bogotaToday, fromCalendarDate } from '../../../../src/modules/core/index.js';
import { followAmendments } from '../../../../src/modules/hr/index.js';
import { SignatureScenario } from '../../contract/support/signature-scenario.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { contractFile, directorParty } from './hiring-fixture.js';
import { staffFixture, type Staff } from './people-fixture.js';

// Prórrogas y otrosíes (B51, E4.2): un colaborador activo con contrato firmado, Talento Humano,
// una persona de la Dirección que firma por la empresa y una pasada del worker. Datos ficticios.

export class AmendmentScenario extends SignatureScenario {
  /** Una pasada del worker de las modificaciones del contrato laboral. */
  async amendmentWork(): Promise<{ signed: number; closed: number; applied: number }> {
    return followAmendments({ database: this.workerDatabase(), clock: this.clock });
  }
}

export interface AmendmentContext {
  readonly staff: Staff;
  readonly director: Person;
  readonly path: string;
  readonly prepare: (change: ContractAmendmentChange, key?: string) => request.Test;
}

export function today(s: AccessScenario, days = 0): string {
  return addDays(bogotaToday(s.clock.now()), days);
}

/** Colaborador con contrato firmado; con `fixedUntil`, a término fijo hasta esa fecha. */
export async function amendmentFixture(
  s: AccessScenario,
  label: string,
  fixedUntil?: string,
): Promise<AmendmentContext> {
  const staff = await staffFixture(s, label);
  const director = await s.person(`${label}-direccion`, ['DIRECCION']);
  const partyId = await directorParty(s);
  await s.inTenant(async (tx) => {
    await tx.user.update({ where: { id: director.id }, data: { partyId } });
    if (fixedUntil === undefined) return;
    await tx.hrContract.updateMany({
      where: { employeeId: staff.workerEmployeeId },
      data: { type: 'fixed', endsOn: fromCalendarDate(fixedUntil) },
    });
  });
  const path = `/v1/hr/employees/${staff.workerEmployeeId}/contract/amendments`;
  const fileId = await contractFile(s, staff.hr);
  const prepare = (change: ContractAmendmentChange, key: string = crypto.randomUUID()) =>
    s
      .post(path, staff.hr.session, {
        change,
        file_id: fileId,
        company_signer_id: director.id,
        message: null,
      })
      .set('Idempotency-Key', key);
  return { staff, director, path, prepare };
}

export async function prepared(
  context: AmendmentContext,
  change: ContractAmendmentChange,
): Promise<string> {
  const created = await context.prepare(change);
  expect(created.status, created.text).toBe(201);
  return contractAmendmentCreatedSchema.parse(created.body).id;
}

export async function listed(
  s: AmendmentScenario,
  context: AmendmentContext,
  person: Person,
): Promise<ContractAmendment[]> {
  const response = await s.get(context.path, person.session);
  expect(response.status, response.text).toBe(200);
  return contractAmendmentListResponseSchema.parse(response.body).data;
}

/** El colaborador firma con su correo de trabajo, luego la Dirección, y se sella el PDF. */
export async function signedByAll(
  s: AmendmentScenario,
  context: AmendmentContext,
  id: string,
): Promise<void> {
  const employee = await s.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: context.staff.workerEmployeeId } }),
  );
  await s.signatureWork();
  await s.clientSigns(employee.workEmail);
  const signed = await s.post(`${context.path}/${id}/actions/sign`, context.director.session, {
    accept: true,
  });
  expect(signed.status, signed.text).toBe(204);
  await s.signatureWork();
}
