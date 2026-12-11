import { employeeDetailResponseSchema, uploadLinkResponseSchema } from '@arza/contracts';
import type request from 'supertest';

import { staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { put } from '../../sst/support/sst-fixture.js';
import { putJson, remove } from '../../support/image-steps.js';

// Escrituras de la foto (B51, E3) y de la sede de trabajo (B51, E7) del colaborador en la ficha. La imagen se marca disponible en la
// base, sin esperar al antivirus del worker.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

const IMAGE = { file_name: 'Foto.png', mime_type: 'image/png', size_bytes: 68 };

const photoOf = (staff: Staff) => `/v1/hr/employees/${staff.workerEmployeeId}/photo`;

/** Imagen que subió Talento Humano para la ficha, marcada disponible. */
async function hrImage(scenario: AccessScenario, staff: Staff): Promise<string> {
  const asked = await scenario.post(`${photoOf(staff)}/uploads`, staff.hr.session, IMAGE);
  const link = uploadLinkResponseSchema.parse(asked.body);
  await scenario.db.withTenant({ tenantId: scenario.tenant.id, userId: null }, (tx) =>
    tx.file.update({
      where: { id: link.id },
      data: { scanStatus: 'available', sha256: '0'.repeat(64), scannedAt: new Date() },
    }),
  );
  return link.id;
}

export const HR_PHOTO_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/employees/{id}/photo/uploads': async (scenario) => {
    const staff = await staffFixture(scenario, 'foto-enlace-auditoria');
    return { test: scenario.post(`${photoOf(staff)}/uploads`, staff.hr.session, IMAGE) };
  },
  'PUT /v1/hr/employees/{id}/photo': async (scenario) => {
    const staff = await staffFixture(scenario, 'foto-ficha-auditoria');
    const file = await hrImage(scenario, staff);
    return { test: putJson(scenario, photoOf(staff), staff.hr.session, { file_id: file }) };
  },
  'DELETE /v1/hr/employees/{id}/photo': async (scenario) => {
    const staff = await staffFixture(scenario, 'foto-quitar-auditoria');
    const file = await hrImage(scenario, staff);
    await putJson(scenario, photoOf(staff), staff.hr.session, { file_id: file });
    return { test: remove(scenario, photoOf(staff), staff.hr.session) };
  },
  'PUT /v1/hr/employees/{id}/site': async (scenario) => {
    const staff = await staffFixture(scenario, 'sede-ficha-auditoria');
    const site = await scenario.inTenant((tx) =>
      tx.site.create({
        data: {
          tenantId: scenario.tenant.id,
          name: 'Sede auditoría',
          city: 'Cali',
          address: 'Cra 1',
        },
      }),
    );
    const path = `/v1/hr/employees/${staff.workerEmployeeId}`;
    const detail = employeeDetailResponseSchema.parse(
      (await scenario.get(path, staff.hr.session)).body,
    );
    const body = { site_id: site.id };
    return { test: put(scenario, `${path}/site`, staff.hr, body, detail.employee.version) };
  },
};
