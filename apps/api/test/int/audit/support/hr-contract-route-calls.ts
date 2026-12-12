import { hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { putVersioned } from '../../fin/support/ledger-steps.js';
import { hiringFixture } from '../../hr/support/hiring-fixture.js';
import { availableFile, staffFixture } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Documentos del contrato laboral (B51, E4): el certificado de evidencias de la firma y el PDF de
// un contrato registrado. El proceso se da por sellado en la base, sin esperar al worker.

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
