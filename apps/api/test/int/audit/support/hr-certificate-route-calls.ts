import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';

import { hrCreatedResponseSchema } from '@arza/contracts';
import request from 'supertest';

import {
  certificateExpiry,
  certificateLinkHash,
} from '../../../../src/modules/hr/application/certificate-mail.js';
import { FileStorage } from '../../../../src/modules/doc/index.js';
import { staffFixture } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { WEB_ORIGIN, freshIp } from '../../iam/support/iam-fixtures.js';
import { readyCertificate } from './hr-certificate-fixture.js';

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

function final(test: request.Test): PendingRequest {
  return { test };
}

/** Un certificado del colaborador, listo, con su enlace de correo vigente. */
async function linkedCertificate(
  scenario: AccessScenario,
  slug: string,
): Promise<{ readonly id: string; readonly token: string }> {
  const { worker } = await staffFixture(scenario, slug);
  const requested = await scenario.post('/v1/hr/me/certificates', worker.session, {
    include_salary: false,
  });
  const { id } = hrCreatedResponseSchema.parse(requested.body);
  const token = randomBytes(32).toString('base64url');
  await readyCertificate(scenario, worker, id, {
    past: true,
    delivery: 'email',
    mailedAt: scenario.clock.now(),
    linkTokenHash: certificateLinkHash(token),
    linkExpiresAt: certificateExpiry(scenario.clock.now()),
  });
  return { id, token };
}

function publicCall(scenario: AccessScenario, path: string, token: string): request.Test {
  return request(scenario.app.getHttpServer())
    .post(path)
    .set('Origin', WEB_ORIGIN)
    .set('X-Forwarded-For', freshIp())
    .send({ token });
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
  'POST /v1/hr/employees/{id}/certificates': async (scenario) => {
    const { hr, workerEmployeeId } = await staffFixture(scenario, 'certificado-directo');
    const { worker } = await staffFixture(scenario, 'certificado-plantilla');
    // El primer certificado deja publicado FT-GTH-096 con su Word en la empresa.
    const requested = await scenario.post('/v1/hr/me/certificates', worker.session, {
      include_salary: false,
    });
    await readyCertificate(scenario, worker, hrCreatedResponseSchema.parse(requested.body).id);
    return final(
      scenario.post('/v1/hr/employees/' + workerEmployeeId + '/certificates', hr.session, {
        include_salary: false,
        addressee: null,
      }),
    );
  },
  'POST /v1/hr/employees/{id}/certificates/{requestId}/download-link': async (scenario) => {
    const { worker, hr, workerEmployeeId } = await staffFixture(scenario, 'certificado-th');
    const requested = await scenario.post('/v1/hr/me/certificates', worker.session, {
      include_salary: false,
    });
    const { id } = hrCreatedResponseSchema.parse(requested.body);
    await readyCertificate(scenario, worker, id);
    const path = '/v1/hr/employees/' + workerEmployeeId + '/certificates/' + id + '/download-link';
    return final(scenario.post(path, hr.session));
  },
  'POST /v1/public/hr/certificates/open': async (scenario) => {
    const { token } = await linkedCertificate(scenario, 'certificado-enlace');
    return final(publicCall(scenario, '/v1/public/hr/certificates/open', token));
  },
  'POST /v1/public/hr/certificates/document': async (scenario) => {
    const { id, token } = await linkedCertificate(scenario, 'certificado-pdf');
    await scenario.app
      .get(FileStorage)
      .put(
        { key: 'certificate-audit-' + id, contentType: 'application/pdf', sizeBytes: 100 },
        Readable.from([Buffer.alloc(100)]),
      );
    return final(publicCall(scenario, '/v1/public/hr/certificates/document', token));
  },
};
