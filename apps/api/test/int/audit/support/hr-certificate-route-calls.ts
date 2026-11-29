import { formDefinitionSchema, hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';

import type { TenantTransaction } from '../../../../src/platform/database/tenant-context.js';
import { staffFixture } from '../../hr/support/people-fixture.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

function final(test: request.Test): PendingRequest {
  return { test };
}

async function readyCertificate(
  scenario: AccessScenario,
  worker: Person,
  id: string,
): Promise<void> {
  const tenantId = scenario.tenant.id;
  const at = scenario.clock.now();
  await scenario.inTenant(async (tx) => {
    const recordId = await storedCertificate(tx, { tenantId, at, id });
    await tx.hrEmploymentCertificate.update({
      where: { id },
      data: {
        status: 'issued',
        recordId,
        code: 'CER-AUDIT-0001',
        decidedBy: worker.id,
        decidedAt: at,
      },
    });
  });
}

async function certificateTemplate(tx: TenantTransaction, tenantId: string, at: Date) {
  const where = { code: 'FT-GTH-096', status: 'published' } as const;
  const existing = await tx.docFormTemplate.findFirst({ where });
  return (
    existing ??
    tx.docFormTemplate.create({
      data: {
        ...where,
        tenantId,
        name: 'Certificado de prueba',
        formVersion: 1,
        fillMode: 'manual',
        classification: 'confidential',
        definition: formDefinitionSchema.parse({
          sections: [
            {
              key: 'datos',
              title: 'Datos',
              fields: [{ key: 'numero', label: 'Número', type: 'text' }],
            },
          ],
        }),
        publishedAt: at,
      },
    })
  );
}

async function storedCertificate(
  tx: TenantTransaction,
  input: { tenantId: string; at: Date; id: string },
): Promise<string> {
  const { tenantId, at, id } = input;
  const template = await certificateTemplate(tx, tenantId, at);
  const file = await tx.file.create({
    data: {
      tenantId,
      storageKey: 'certificate-audit-' + id,
      fileName: 'Certificado de prueba.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      scanStatus: 'available',
      scannedAt: at,
      sha256: 'a'.repeat(64),
    },
  });
  const record = await tx.docFormRecord.create({
    data: {
      tenantId,
      code: 'FT-GTH-096-2026-9999',
      templateId: template.id,
      templateVersion: template.formVersion,
      data: {},
      classification: 'confidential',
      entityType: 'hr_employee_certificate',
      entityId: id,
      status: 'completed',
      completedAt: at,
      submittedAt: at,
      renderStatus: 'ready',
      pdfFileId: file.id,
    },
  });
  return record.id;
}

export const HR_CERTIFICATE_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/me/certificates': async (scenario) => {
    const { worker } = await staffFixture(scenario, 'certificado-auditoria');
    return final(
      scenario.post('/v1/hr/me/certificates', worker.session, { include_salary: false }),
    );
  },
  'POST /v1/hr/employees/{id}/certificates/{requestId}/actions/decide': async (scenario) => {
    const { worker, hr, workerEmployeeId } = await staffFixture(scenario, 'certificado-decision');
    const requested = await scenario.post('/v1/hr/me/certificates', worker.session, {
      include_salary: false,
    });
    const { id } = hrCreatedResponseSchema.parse(requested.body);
    return final(
      scenario
        .post(
          '/v1/hr/employees/' + workerEmployeeId + '/certificates/' + id + '/actions/decide',
          hr.session,
          { decision: 'reject' },
        )
        .set('If-Match', '"1"'),
    );
  },
  'POST /v1/hr/me/certificates/{id}/download-link': async (scenario) => {
    const { worker } = await staffFixture(scenario, 'certificado-descarga');
    const requested = await scenario.post('/v1/hr/me/certificates', worker.session, {
      include_salary: false,
    });
    const { id } = hrCreatedResponseSchema.parse(requested.body);
    await readyCertificate(scenario, worker, id);
    return final(scenario.post('/v1/hr/me/certificates/' + id + '/download-link', worker.session));
  },
};
