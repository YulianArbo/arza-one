import {
  disciplinaryMemoListResponseSchema,
  disciplinaryMemoSchema,
  hrCreatedResponseSchema,
  ownDisciplinaryMemoListResponseSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { renderPdfs } from './support/discipline-fixture.js';
import { staffFixture, type Staff } from './support/people-fixture.js';

// Memorando de instrucción (B51, E6.2, decisión 54): no es una sanción. Talento humano lo emite,
// el worker genera el PDF y el colaborador lo lee, confirma la lectura y responde una vez. El texto
// va cifrado y cada consulta queda en la auditoría.

const s = new AccessScenario('memorando de instrucción');
const MEMOS = '/v1/hr/disciplinary-memos';
const OWN = '/v1/hr/me/disciplinary-memos';
const MEMO = {
  subject: 'Registro semanal de horas',
  body: 'Registre sus horas en la plataforma cada viernes antes de las 5:00 p. m.',
};
const REPLY = 'Entendido; desde esta semana registro las horas cada viernes.';

async function issue(staff: Staff, person: Person = staff.hr) {
  return s
    .post(MEMOS, person.session, { employee_id: staff.workerEmployeeId, ...MEMO })
    .set('Idempotency-Key', uuidv7());
}

async function mine(person: Person) {
  const response = await s.post(`${OWN}/read`, person.session);
  return ownDisciplinaryMemoListResponseSchema.parse(response.body).data;
}

/** Un memorando emitido por Talento humano, con el PDF ya generado. */
async function renderedMemo(staff: Staff): Promise<string> {
  expect((await issue(staff, staff.boss)).status).toBe(403);
  const created = await issue(staff);
  expect(created.status, created.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(created.body);
  const stored = await s.inTenant((tx) =>
    tx.hrDisciplinaryMemo.findUniqueOrThrow({ where: { id } }),
  );
  expect(stored.code).toMatch(/^MEM-\d{4}-\d{4}$/u);
  expect(stored.bodyEncrypted).not.toContain('viernes');
  expect(await mine(staff.worker)).toEqual([]);
  expect(await renderPdfs(s)).toMatchObject({ memos: 1 });
  return id;
}

it('el colaborador lee el memorando, confirma la lectura y responde una vez', async () => {
  const staff = await staffFixture(s, 'memo');
  const id = await renderedMemo(staff);
  const [memo] = await mine(staff.worker);
  expect(memo).toMatchObject({ id, ...MEMO, read_on: null, pdf_ready: true });
  const ack = `${OWN}/${id}/actions/acknowledge`;
  const reply = `${OWN}/${id}/actions/reply`;
  expect((await s.post(reply, staff.worker.session, { reply: REPLY })).status).toBe(409);
  expect((await s.post(ack, staff.peer.session)).status).toBe(404);
  expect((await s.post(ack, staff.worker.session)).status).toBe(204);
  expect((await s.post(ack, staff.worker.session)).status).toBe(409);
  expect((await s.post(reply, staff.worker.session, { reply: REPLY })).status).toBe(204);
  expect((await s.post(reply, staff.worker.session, { reply: REPLY })).status).toBe(409);
  const pdf = await s.post(`${OWN}/${id}/download-link`, staff.worker.session);
  expect(pdf.status, pdf.text).toBe(200);
});

it('Talento humano ve la respuesta y cada paso queda en la auditoría', async () => {
  const staff = await staffFixture(s, 'memo-th');
  const id = await renderedMemo(staff);
  await s.post(`${OWN}/read`, staff.worker.session).expect(200);
  await s.post(`${OWN}/${id}/actions/acknowledge`, staff.worker.session).expect(204);
  await s.post(`${OWN}/${id}/actions/reply`, staff.worker.session, { reply: REPLY }).expect(204);
  const list = disciplinaryMemoListResponseSchema.parse(
    (await s.get(MEMOS, staff.hr.session)).body,
  );
  const summary = list.data.find((item) => item.id === id);
  expect(summary).toMatchObject({ replied_on: expect.any(String) as string, pdf_ready: true });
  expect(summary).not.toHaveProperty('body');
  const detail = disciplinaryMemoSchema.parse(
    (await s.post(`${MEMOS}/${id}/read`, staff.hr.session)).body,
  );
  expect(detail.reply).toBe(REPLY);
  expect((await s.post(`${MEMOS}/${id}/download-link`, staff.hr.session)).status).toBe(200);
  const audits = await s.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: id }, select: { action: true } }),
  );
  expect(audits.map(({ action }) => action)).toEqual(
    expect.arrayContaining([
      'hr.disciplinary.memo_issue',
      'hr.disciplinary.memo_render',
      'hr.disciplinary.memo_read_own',
      'hr.disciplinary.memo_ack',
      'hr.disciplinary.memo_reply',
      'hr.disciplinary.memo_read',
    ]),
  );
});

it('el memorando no cuenta como sanción y otra empresa no lo ve', async () => {
  const staff = await staffFixture(s, 'memo-aislado');
  const { id } = hrCreatedResponseSchema.parse((await issue(staff)).body);
  const cases = await s.inTenant((tx) =>
    tx.hrDisciplinaryCase.count({ where: { employeeId: staff.workerEmployeeId } }),
  );
  expect(cases).toBe(0);
  const stranger = await s.person('memo-ajeno', ['TALENTO_HUMANO'], {
    tenantId: s.otherTenant.id,
  });
  expect((await s.get(MEMOS, stranger.session)).body).toEqual({ data: [] });
  expect((await s.post(`${MEMOS}/${id}/read`, stranger.session)).status).toBe(404);
  expect((await s.post(`${MEMOS}/${uuidv7()}/read`, staff.hr.session)).status).toBe(404);
});

it('reintenta la emisión sin duplicar el memorando ni reutilizar la clave para otra persona', async () => {
  const staff = await staffFixture(s, 'memo-clave');
  const key = uuidv7();
  const request = (employee_id: string) =>
    s.post(MEMOS, staff.hr.session, { employee_id, ...MEMO }).set('Idempotency-Key', key);
  const first = await request(staff.workerEmployeeId);
  expect(first.status, first.text).toBe(201);
  const repeat = await request(staff.workerEmployeeId);
  expect(repeat.status, repeat.text).toBe(201);
  expect(repeat.body).toEqual(first.body);
  expect((await request(staff.peerEmployeeId)).status).toBe(409);
  const count = await s.inTenant((tx) =>
    tx.hrDisciplinaryMemo.count({ where: { employeeId: staff.workerEmployeeId } }),
  );
  expect(count).toBe(1);
});

it('el memorando en preparación no ofrece descarga ni recibido al colaborador', async () => {
  const staff = await staffFixture(s, 'memo-pendiente');
  const { id } = hrCreatedResponseSchema.parse((await issue(staff)).body);
  const result = await s.post(`${MEMOS}/${id}/read`, staff.hr.session);
  expect(disciplinaryMemoSchema.parse(result.body)).toMatchObject({
    pdf_ready: false,
    reply: null,
  });
  expect((await s.post(`${MEMOS}/${id}/download-link`, staff.hr.session)).status).toBe(404);
  expect((await s.post(`${OWN}/${id}/download-link`, staff.worker.session)).status).toBe(404);
  const acknowledge = `${OWN}/${id}/actions/acknowledge`;
  expect((await s.post(acknowledge, staff.worker.session)).status).toBe(404);
  expect((await s.post(acknowledge, staff.hr.session)).status).toBe(404);
  expect(await mine(staff.hr)).toEqual([]);
});
