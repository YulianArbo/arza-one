import {
  employeeDetailResponseSchema,
  hrCreatedResponseSchema,
  type ContractPreparation,
  type EmployeeDetail,
} from '@arza/contracts';
import type request from 'supertest';
import { expect } from 'vitest';

import { addDays, bogotaToday, seedCore } from '../../../../src/modules/core/index.js';
import { systemClock } from '../../../../src/platform/clock/clock.js';
import { putVersioned } from '../../fin/support/ledger-steps.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { apiDatabase } from '../../support/integration-database.js';
import { hiringFixture, type HiringBody } from './hiring-fixture.js';
import { personalData, saveSection, socialSecurity } from './record-fixture.js';

// Vinculación con el formato oficial (B52, etapa 4): sin PDF propio, el contrato queda en
// preparación hasta que Talento Humano escribe las condiciones, lo genera y lo revisa.

export interface PreparationContext {
  readonly hr: Person;
  readonly director: Person;
  readonly employeeId: string;
  readonly path: string;
}

/** Prepara la vinculación sin PDF propio. */
export async function preparingHiring(
  s: AccessScenario,
  overrides: Partial<HiringBody> & { readonly ends_on?: string } = {},
): Promise<PreparationContext> {
  await seedCore(apiDatabase(), [s.tenant.id], systemClock);
  const { body, prepare, recruiter, director } = await hiringFixture(s);
  const created = await prepare({ ...body, ...overrides, contract_file_id: null });
  expect(created.status, created.text).toBe(201);
  const { id: employeeId } = hrCreatedResponseSchema.parse(created.body);
  const path = `/v1/hr/employees/${employeeId}`;
  return { hr: recruiter, director, employeeId, path };
}

export async function detailOf(
  s: AccessScenario,
  person: Person,
  path: string,
): Promise<EmployeeDetail> {
  const response = await s.get(path, person.session);
  expect(response.status, response.text).toBe(200);
  return employeeDetailResponseSchema.parse(response.body);
}

export async function preparationOf(
  s: AccessScenario,
  context: PreparationContext,
): Promise<ContractPreparation> {
  const { contract } = await detailOf(s, context.hr, context.path);
  if (contract?.preparation === null || contract?.preparation === undefined) {
    throw new Error('El contrato no está en preparación.');
  }
  return contract.preparation;
}

async function versionOf(s: AccessScenario, context: PreparationContext): Promise<number> {
  return (await detailOf(s, context.hr, context.path)).contract?.version ?? 0;
}

export async function saveTerms(
  s: AccessScenario,
  context: PreparationContext,
  terms: object,
  person = context.hr,
): Promise<request.Response> {
  const version = await versionOf(s, context);
  return putVersioned(s, `${context.path}/contract/terms`, person, { terms }, version);
}

export async function contractAction(
  s: AccessScenario,
  context: PreparationContext,
  action: 'generate' | 'send',
  person = context.hr,
): Promise<request.Response> {
  const version = await versionOf(s, context);
  const body = action === 'send' ? { reviewed: true } : {};
  return s
    .post(`${context.path}/contract/actions/${action}`, person.session, body)
    .set('If-Match', `"${String(version)}"`);
}

const NOT_APPLICABLE = { status: 'not_applicable', justification: 'Prueba ficticia.' };

/** Lo que el formato toma de la ficha: datos personales, emergencia y seguridad social. */
export async function recordForFormat(
  s: AccessScenario,
  context: PreparationContext,
  personal: object = {},
): Promise<void> {
  const { employee } = await detailOf(s, context.hr, context.path);
  const emergency = { name: 'Contacto Ficticio', phone: '+57 300 000 0001' };
  const saved = await saveSection(
    s,
    context.hr,
    context.employeeId,
    { section: 'personal', data: personalData({ emergency_contact: emergency, ...personal }) },
    employee.version,
  );
  expect(saved.status, saved.text).toBe(204);
  const yesterday = addDays(bogotaToday(s.clock.now()), -1);
  const security = await saveSection(s, context.hr, context.employeeId, {
    section: 'social_security',
    data: {
      ...socialSecurity(yesterday),
      health: NOT_APPLICABLE,
      pension: NOT_APPLICABLE,
      severance: NOT_APPLICABLE,
    },
  });
  expect(security.status, security.text).toBe(204);
}

export function indefiniteTerms(overrides: object = {}): object {
  return {
    type: 'indefinite',
    workplace: 'Sitio remoto ficticio de Barranquilla',
    schedule: 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.',
    pay_frequency: 'monthly',
    transport_aid: true,
    functions: 'Desarrollar y probar los módulos asignados. '.repeat(20).trim(),
    ...overrides,
  };
}
