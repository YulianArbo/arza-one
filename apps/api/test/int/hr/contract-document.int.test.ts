import { employeeDetailResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { putVersioned } from '../fin/support/ledger-steps.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { availableFile, staffFixture, type Staff } from './support/people-fixture.js';

// B51, E4 (decisión 24): Talento Humano adjunta el PDF de un contrato registrado que no lo tenía.
// Queda como el documento del contrato y como el soporte recibido del ítem 13 de la historia
// laboral. Datos ficticios.

const scenario = new AccessScenario('pdf del contrato registrado');

/** El colaborador quedó con un contrato registrado sin PDF, como al registrarlo en la ficha. */
async function registeredWithoutPdf(label: string): Promise<Staff> {
  const staff = await staffFixture(scenario, label);
  await scenario.inTenant((tx) =>
    tx.hrContract.updateMany({
      where: { employeeId: staff.workerEmployeeId },
      data: { status: 'registered', documentId: null, envelopeId: null, companySignerId: null },
    }),
  );
  return staff;
}

const documentOf = (staff: Staff) => `/v1/hr/employees/${staff.workerEmployeeId}/contract/document`;

/** El contrato registrado de la prueba ya va en la versión 2: se ajustó después de crearlo. */
function attach(staff: Staff, person: Person, fileId: string, version = 2) {
  return putVersioned(scenario, documentOf(staff), person, { file_id: fileId }, version);
}

it('el PDF queda como documento del contrato y como soporte del ítem 13', async () => {
  const staff = await registeredWithoutPdf('pdf-registrado');
  const file = await availableFile(scenario, staff.hr);
  const attached = await attach(staff, staff.hr, file);
  expect(attached.status, attached.text).toBe(204);
  const detail = employeeDetailResponseSchema.parse(
    (await scenario.get(`/v1/hr/employees/${staff.workerEmployeeId}`, staff.hr.session)).body,
  );
  expect(detail.contract).toMatchObject({ document_available: true, version: 3 });
  expect(detail.file).toContainEqual(
    expect.objectContaining({ item: 'signed_contract', status: 'received', has_support: true }),
  );
  const own = await scenario.post(
    `/v1/hr/employees/${staff.workerEmployeeId}/contract/download-link`,
    staff.worker.session,
  );
  expect(own.status, own.text).toBe(200);
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.count({
      where: { entityId: staff.workerEmployeeId, action: 'hr.contract.document_attach' },
    }),
  );
  expect(audit).toBe(1);
  const again = await attach(staff, staff.hr, await availableFile(scenario, staff.hr), 3);
  expect(again.status).toBe(409);
});

it('solo Talento Humano lo adjunta, con un PDF que cargó, revisado y en la versión vista', async () => {
  const staff = await registeredWithoutPdf('pdf-permisos');
  const byWorker = await attach(staff, staff.worker, await availableFile(scenario, staff.worker));
  expect(byWorker.status).toBe(403);
  const foreign = await attach(staff, staff.hr, await availableFile(scenario, staff.worker));
  expect(foreign.status).toBe(422);
  const stale = await attach(staff, staff.hr, await availableFile(scenario, staff.hr), 7);
  expect(stale.status).toBe(409);
  const signed = await staffFixture(scenario, 'pdf-firmado');
  const toSigned = await attach(signed, signed.hr, await availableFile(scenario, signed.hr));
  expect(toSigned.status).toBe(409);
});

it('nadie de otra empresa adjunta el PDF', async () => {
  const staff = await registeredWithoutPdf('pdf-otra-empresa');
  const outsider = await scenario.person('pdf-otra-th', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  const file = await scenario.db.withTenant(
    { tenantId: scenario.otherTenant.id, userId: outsider.id },
    (tx) =>
      tx.file.create({
        data: {
          tenantId: scenario.otherTenant.id,
          storageKey: `${scenario.otherTenant.id}/${crypto.randomUUID()}`,
          fileName: 'contrato.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          scanStatus: 'available',
          scannedAt: scenario.clock.now(),
          sha256: 'c'.repeat(64),
        },
      }),
  );
  const tried = await attach(staff, outsider, file.id);
  expect(tried.status).toBe(404);
});
