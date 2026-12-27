import { contractAmendmentCreatedSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import {
  amendmentFixture,
  today,
  type AmendmentContext,
} from '../../hr/support/amendment-fixture.js';
import { availableFile } from '../../hr/support/people-fixture.js';
import { fromCalendarDate } from '../../../../src/modules/core/index.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { readyRecord } from './hr-official-fixture.js';

// Prórrogas y otrosíes (B51, E4.2). La firma del colaborador y el sello se dan por hechos en la
// base, sin esperar al worker de firmas.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

async function preparedAmendment(scenario: AccessScenario, label: string) {
  const context = await amendmentFixture(scenario, label);
  const created = await context.prepare({
    kind: 'work_mode',
    effective_on: today(scenario),
    work_mode: 'telework',
  });
  const { id } = contractAmendmentCreatedSchema.parse(created.body);
  const row = await scenario.inTenant((tx) =>
    tx.hrContractAmendment.findUniqueOrThrow({ where: { id } }),
  );
  return { context, row, base: `${context.path}/${id}` };
}

/** El colaborador ya firmó: le toca a la Dirección. */
async function clientSigned(scenario: AccessScenario, envelopeId: string): Promise<void> {
  await scenario.inTenant(async (tx) => {
    await tx.sigSigner.updateMany({
      where: { envelopeId, kind: 'client' },
      data: {
        status: 'signed',
        signedAt: scenario.clock.now(),
        method: 'email_code',
        acceptanceText: 'Aceptación ficticia para la prueba de auditoría.',
      },
    });
    await tx.sigSigner.updateMany({
      where: { envelopeId, kind: 'company' },
      data: { status: 'pending' },
    });
  });
}

/** El proceso quedó sellado, con su PDF firmado y su certificado. */
async function sealed(scenario: AccessScenario, context: AmendmentContext, envelopeId: string) {
  const file = await availableFile(scenario, context.staff.hr);
  await scenario.inTenant((tx) =>
    tx.sigEnvelope.update({
      where: { id: envelopeId },
      data: {
        status: 'completed',
        completedAt: scenario.clock.now(),
        closedAt: scenario.clock.now(),
        sealStatus: 'ready',
        signedFileId: file,
        signedSha256: 'b'.repeat(64),
        evidenceFileId: file,
        verificationCode: `${uuidv7().slice(-4).toUpperCase()}-OTRO-SI00`,
      },
    }),
  );
}

export const HR_AMENDMENT_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/employees/{id}/contract/amendments': async (scenario) => {
    const context = await amendmentFixture(scenario, 'otrosi-auditoria');
    return {
      test: context.prepare({
        kind: 'work_mode',
        effective_on: today(scenario),
        work_mode: 'home',
      }),
    };
  },
  'POST /v1/hr/employees/{id}/contract/amendments/{amendmentId}/actions/send': async (scenario) => {
    const context = await amendmentFixture(scenario, 'otrosi-envio-auditoria');
    const { hr, workerEmployeeId: employeeId } = context.staff;
    const entity = { type: 'hr_contract_amendment', id: uuidv7(), code: 'AN-GTH-001' };
    const formRecordId = await readyRecord(scenario, hr, entity);
    await scenario.inTenant(async (tx) => {
      const contract = await tx.hrContract.findFirstOrThrow({ where: { employeeId } });
      await tx.hrContractAmendment.create({
        data: {
          id: entity.id,
          tenantId: scenario.tenant.id,
          employeeId,
          contractId: contract.id,
          code: 'OTR-2026-9901',
          kind: 'work_mode',
          effectiveOn: fromCalendarDate(today(scenario)),
          newWorkMode: 'telework',
          status: 'preparing',
          formRecordId,
          companySignerId: context.director.id,
          signBy: fromCalendarDate(today(scenario, 5)),
          sentBy: hr.id,
          requestKey: uuidv7(),
        },
      });
    });
    const path = `${context.path}/${entity.id}/actions/send`;
    return { test: scenario.post(path, hr.session).set('If-Match', '"1"') };
  },
  'POST /v1/hr/employees/{id}/contract/amendments/{amendmentId}/actions/sign': async (scenario) => {
    const { context, row, base } = await preparedAmendment(scenario, 'otrosi-firma-auditoria');
    await clientSigned(scenario, row.envelopeId ?? '');
    return {
      test: scenario.post(`${base}/actions/sign`, context.director.session, { accept: true }),
    };
  },
  'POST /v1/hr/employees/{id}/contract/amendments/{amendmentId}/actions/cancel': async (
    scenario,
  ) => {
    const { context, row, base } = await preparedAmendment(scenario, 'otrosi-anula-auditoria');
    return {
      test: scenario
        .post(`${base}/actions/cancel`, context.staff.hr.session, { reason: 'Prueba ficticia.' })
        .set('If-Match', `"${String(row.version)}"`),
    };
  },
  'POST /v1/hr/employees/{id}/contract/amendments/{amendmentId}/download-link': async (
    scenario,
  ) => {
    const { context, base } = await preparedAmendment(scenario, 'otrosi-pdf-auditoria');
    return { test: scenario.post(`${base}/download-link`, context.staff.hr.session) };
  },
  'POST /v1/hr/employees/{id}/contract/amendments/{amendmentId}/evidence-link': async (
    scenario,
  ) => {
    const { context, row, base } = await preparedAmendment(scenario, 'otrosi-cert-auditoria');
    await sealed(scenario, context, row.envelopeId ?? '');
    return { test: scenario.post(`${base}/evidence-link`, context.staff.hr.session) };
  },
};
