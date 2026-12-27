import { hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { expect } from 'vitest';

import { putVersioned } from '../../fin/support/ledger-steps.js';
import { hiringFixture } from '../../hr/support/hiring-fixture.js';
import { availableFile, staffFixture } from '../../hr/support/people-fixture.js';
import {
  indefiniteTerms,
  preparingHiring,
  recordForFormat,
  saveTerms,
} from '../../hr/support/preparation-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { officialForm, readyRecord } from './hr-official-fixture.js';

// Documentos del contrato laboral (B51, E4): el certificado de evidencias de la firma, el PDF de un
// contrato registrado y el contrato con el formato oficial (B52). El proceso se da por sellado en la base, sin esperar al worker.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

export const HR_CONTRACT_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/employees/{id}/contract/evidence-link': async (scenario) => {
    const { prepare, recruiter } = await hiringFixture(scenario);
    const { id } = hrCreatedResponseSchema.parse((await prepare()).body);
    const evidence = await availableFile(scenario, recruiter);
    await scenario.inTenant(async (tx) => {
      const contract = await tx.hrContract.findFirstOrThrow({ where: { employeeId: id } });
      if (contract.envelopeId === null) throw new Error('Falta el proceso de firma');
      await tx.sigEnvelope.update({
        where: { id: contract.envelopeId },
        data: {
          status: 'completed',
          completedAt: scenario.clock.now(),
          closedAt: scenario.clock.now(),
          sealStatus: 'ready',
          signedFileId: evidence,
          signedSha256: 'b'.repeat(64),
          evidenceFileId: evidence,
          verificationCode: `${uuidv7().slice(-4).toUpperCase()}-PRUE-BA00`,
        },
      });
    });
    return {
      test: scenario.post(`/v1/hr/employees/${id}/contract/evidence-link`, recruiter.session),
    };
  },
  'PUT /v1/hr/employees/{id}/contract/terms': async (scenario) => {
    const { hr, path } = await preparingHiring(scenario);
    const terms = indefiniteTerms();
    return { test: putVersioned(scenario, `${path}/contract/terms`, hr, { terms }, 1) };
  },
  'POST /v1/hr/employees/{id}/contract/actions/generate': async (scenario) => {
    const context = await preparingHiring(scenario);
    await recordForFormat(scenario, context);
    expect((await saveTerms(scenario, context, indefiniteTerms())).status).toBe(204);
    await officialForm(scenario, 'CT-GTH-001');
    const path = `${context.path}/contract/actions/generate`;
    return { test: scenario.post(path, context.hr.session, {}).set('If-Match', '"2"') };
  },
  'POST /v1/hr/employees/{id}/contract/actions/send': async (scenario) => {
    const { hr, path, employeeId } = await preparingHiring(scenario);
    const contract = await scenario.inTenant((tx) =>
      tx.hrContract.findFirstOrThrow({ where: { employeeId } }),
    );
    const entity = { type: 'hr_contract', id: contract.id, code: 'CT-GTH-001' };
    const formRecordId = await readyRecord(scenario, hr, entity);
    await scenario.inTenant((tx) =>
      tx.hrContract.update({ where: { id: contract.id }, data: { formRecordId } }),
    );
    const sent = scenario.post(`${path}/contract/actions/send`, hr.session, { reviewed: true });
    return { test: sent.set('If-Match', '"2"') };
  },
  'PUT /v1/hr/employees/{id}/contract/document': async (scenario) => {
    const staff = await staffFixture(scenario, 'pdf-contrato-auditoria');
    await scenario.inTenant((tx) =>
      tx.hrContract.updateMany({
        where: { employeeId: staff.workerEmployeeId },
        data: { status: 'registered', documentId: null, envelopeId: null, companySignerId: null },
      }),
    );
    const path = `/v1/hr/employees/${staff.workerEmployeeId}/contract/document`;
    const file = await availableFile(scenario, staff.hr);
    return { test: putVersioned(scenario, path, staff.hr, { file_id: file }, 2) };
  },
};
