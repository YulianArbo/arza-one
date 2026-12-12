import { employeeDetailResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { AccessScenario } from '../iam/support/access-scenario.js';
import { getImage, putJson, remove, samplePng, uploadImage } from '../support/image-steps.js';
import { staffFixture, type Staff } from './support/people-fixture.js';

// B51, E3: Talento Humano pone la foto del colaborador en la ficha, con una imagen que subió y que
// pasó el antivirus. Es independiente de la foto de la cuenta (decisión 17). El colaborador ve solo
// la suya; nadie de otra empresa la ve. Datos ficticios.

const scenario = new AccessScenario('foto del colaborador');

const photoOf = (staff: Staff) => `/v1/hr/employees/${staff.workerEmployeeId}/photo`;

async function hasPhoto(staff: Staff): Promise<boolean> {
  const response = await scenario.get(
    `/v1/hr/employees/${staff.workerEmployeeId}`,
    staff.hr.session,
  );
  expect(response.status, response.text).toBe(200);
  return employeeDetailResponseSchema.parse(response.body).employee.has_photo;
}

async function withPhoto(label: string): Promise<Staff> {
  const staff = await staffFixture(scenario, label);
  const file = await uploadImage(scenario, staff.hr, `${photoOf(staff)}/uploads`);
  const saved = await putJson(scenario, photoOf(staff), staff.hr.session, { file_id: file });
  expect(saved.status, saved.text).toBe(204);
  return staff;
}

it('Talento Humano pone la foto y queda aparte de la foto de la cuenta', async () => {
  const staff = await withPhoto('foto-ficha');
  expect(await hasPhoto(staff)).toBe(true);
  const shown = await getImage(scenario, photoOf(staff), staff.hr.session);
  expect(shown.status).toBe(200);
  expect(shown.headers['content-type']).toBe('image/png');
  expect(Buffer.compare(shown.body as Buffer, samplePng().content)).toBe(0);
  const own = await getImage(scenario, photoOf(staff), staff.worker.session);
  expect(own.status).toBe(200);
  const account = await getImage(scenario, '/v1/me/photo', staff.worker.session);
  expect(account.status).toBe(404);
  const actions = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({
      where: { entityId: staff.workerEmployeeId, action: { startsWith: 'hr.employee.photo' } },
      select: { action: true },
    }),
  );
  expect(actions.map(({ action }) => action)).toEqual(['hr.employee.photo_update']);
});

it('quitar la foto vuelve a las iniciales y queda en la auditoría', async () => {
  const staff = await withPhoto('foto-quitar');
  const removed = await remove(scenario, photoOf(staff), staff.hr.session);
  expect(removed.status, removed.text).toBe(204);
  expect(await hasPhoto(staff)).toBe(false);
  expect((await getImage(scenario, photoOf(staff), staff.hr.session)).status).toBe(404);
  const removal = await scenario.inTenant((tx) =>
    tx.auditEvent.count({
      where: { entityId: staff.workerEmployeeId, action: 'hr.employee.photo_remove' },
    }),
  );
  expect(removal).toBe(1);
});

it('solo Talento Humano la cambia, con una imagen que subió y ya revisada', async () => {
  const staff = await staffFixture(scenario, 'foto-permisos');
  const upload = await scenario.post(`${photoOf(staff)}/uploads`, staff.worker.session, {
    file_name: 'Foto.png',
    mime_type: 'image/png',
    size_bytes: 68,
  });
  expect(upload.status).toBe(403);
  const fromAccount = await uploadImage(scenario, staff.worker, '/v1/me/photo/uploads');
  const foreign = await putJson(scenario, photoOf(staff), staff.hr.session, {
    file_id: fromAccount,
  });
  expect(foreign.status).toBe(422);
  const unscanned = await uploadImage(scenario, staff.hr, `${photoOf(staff)}/uploads`, {
    scan: false,
  });
  const early = await putJson(scenario, photoOf(staff), staff.hr.session, { file_id: unscanned });
  expect(early.status).toBe(409);
  const file = await uploadImage(scenario, staff.hr, `${photoOf(staff)}/uploads`);
  const byWorker = await putJson(scenario, photoOf(staff), staff.worker.session, { file_id: file });
  expect(byWorker.status).toBe(403);
  expect((await remove(scenario, photoOf(staff), staff.worker.session)).status).toBe(403);
  expect(await hasPhoto(staff)).toBe(false);
});

it('nadie ve la foto de otra persona ni la de otra empresa', async () => {
  const staff = await withPhoto('foto-ajena');
  expect((await getImage(scenario, photoOf(staff), staff.peer.session)).status).toBe(404);
  const outsider = await scenario.person('foto-otra-th', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await getImage(scenario, photoOf(staff), outsider.session)).status).toBe(404);
  const file = await uploadImage(scenario, outsider, '/v1/me/photo/uploads', {
    tenantId: scenario.otherTenant.id,
  });
  const foreign = await putJson(scenario, photoOf(staff), outsider.session, { file_id: file });
  expect(foreign.status).toBe(404);
  expect(await hasPhoto(staff)).toBe(true);
});
