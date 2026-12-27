import type { RecordSection } from '@arza/contracts';
import type request from 'supertest';

import { addDays, bogotaToday, seedCore } from '../../../../src/modules/core/index.js';
import { systemClock } from '../../../../src/platform/clock/clock.js';
import { putVersioned } from '../../fin/support/ledger-steps.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { apiDatabase } from '../../support/integration-database.js';

// Secciones ficticias de la ficha del colaborador (B52).

const PENDING = { status: 'pending' } as const;

/** Seguridad social con la ARL afiliada ese día y lo demás pendiente. */
export function socialSecurity(affiliatedOn: string, risk: object = {}): object {
  return {
    health: PENDING,
    pension: PENDING,
    risk: {
      status: 'affiliated',
      entity: 'COLMENA',
      affiliated_on: affiliatedOn,
      risk_class: 'I',
      ...risk,
    },
    family: PENDING,
    severance: PENDING,
  };
}

export interface SectionChange {
  readonly section: RecordSection;
  readonly data: object;
}

export function saveSection(
  scenario: AccessScenario,
  person: Person,
  employeeId: string,
  change: SectionChange,
  version = 0,
): request.Test {
  return putVersioned(
    scenario,
    `/v1/hr/employees/${employeeId}/record`,
    person,
    { change },
    version,
  );
}

/** Afilia a la ARL desde la víspera del ingreso: sin esto no se puede vincular. */
export async function riskCovered(
  scenario: AccessScenario,
  recruiter: Person,
  employeeId: string,
): Promise<void> {
  await seedCore(apiDatabase(), [scenario.tenant.id], systemClock);
  const yesterday = addDays(bogotaToday(scenario.clock.now()), -1);
  const saved = await saveSection(scenario, recruiter, employeeId, {
    section: 'social_security',
    data: socialSecurity(yesterday),
  });
  if (saved.status !== 204) throw new Error(saved.text);
}

export function personalData(overrides: object = {}): Record<string, unknown> {
  return {
    id_issued_on: '2010-05-04',
    id_issued_at: 'Barranquilla',
    birth_date: '1991-04-30',
    sex: 'F',
    nationality: 'Colombiana',
    address: 'Calle ficticia 1 # 2-3',
    municipality_code: '08001',
    personal_phone: '+57 300 000 0000',
    ...overrides,
  };
}
