import { requestNoticeInfoSchema, type Notice } from '@arza/contracts';
import request from 'supertest';
import { expect, it } from 'vitest';

import type { Person } from '../iam/support/access-scenario.js';
import { WEB_ORIGIN, errorCode, freshIp, tenantScope } from '../iam/support/iam-fixtures.js';
import { REQUESTS, RequestScenario } from './support/request-scenario.js';

// El aviso de privacidad que vio quien presenta una solicitud sobre sus datos (checklist B11): se
// guarda la versión vigente, cambia con cada publicación y nunca impide presentar la solicitud.
// Datos ficticios.

const scenario = new RequestScenario('privacidad aviso mostrado');
const PUBLIC_NOTICE = '/v1/public/privacy-requests/notice';

async function shown() {
  const response = await request(scenario.app.getHttpServer())
    .get(PUBLIC_NOTICE)
    .set('Origin', WEB_ORIGIN)
    .set('X-Forwarded-For', freshIp());
  expect(response.status, response.text).toBe(200);
  return requestNoticeInfoSchema.parse(response.body).notice;
}

async function publishNotice(officer: Person): Promise<Notice> {
  return scenario.publish(officer, await scenario.draft(officer, 'privacy_notice', []));
}

/** La fila y los cambios de auditoría de su recepción. */
async function stored(code: string) {
  return scenario.inTenant(async (tx) => {
    const row = await tx.privacyRequest.findFirstOrThrow({ where: { code } });
    const event = await tx.auditEvent.findFirstOrThrow({
      where: { entityId: row.id, action: 'privacy.request.receive' },
    });
    return { row, changes: event.changes };
  });
}

it('sin un aviso publicado la solicitud se recibe y queda dicho en la auditoría', async () => {
  expect(await shown()).toBeNull();
  const none = await stored((await scenario.filePublic({ notice_id: null })).code);
  expect(none.row.privacyNoticeId).toBeNull();
  expect(none.changes).toMatchObject({ privacy_notice: 'not_published' });
  const silent = await stored((await scenario.filePublic()).code);
  expect(silent.changes).toMatchObject({ privacy_notice: 'not_reported' });
});

it('guarda la versión que se mostró, aunque después se publique otra', async () => {
  const officer = await scenario.officer();
  const first = await publishNotice(officer);
  expect(await shown()).toEqual({
    id: first.id,
    title: first.title,
    body: first.body,
    version_number: first.version_number,
  });
  const { row, changes } = await stored((await scenario.filePublic({ notice_id: first.id })).code);
  expect(changes).toMatchObject({
    privacy_notice: 'shown',
    privacy_notice_version: first.version_number,
  });
  const second = await publishNotice(officer);
  expect((await shown())?.id).toBe(second.id);
  expect((await scenario.privacyRequest(officer, row.id)).privacy_notice).toEqual({
    title: first.title,
    version_number: first.version_number,
  });
});

it('con una versión reemplazada, de otra clase o de otra empresa responde 409 y no guarda', async () => {
  const officer = await scenario.officer();
  const old = await publishNotice(officer);
  await publishNotice(officer);
  const policy = await scenario.publish(
    officer,
    await scenario.draft(officer, 'privacy_policy', []),
  );
  const stranger = await scenario.officer(scenario.otherTenant.id);
  const foreign = await publishNotice(stranger);
  for (const notice of [old, policy, foreign]) {
    const body = scenario.publicBody({ notice_id: notice.id });
    const response = await scenario.public('', body);
    expect(response.status, response.text).toBe(409);
    expect(errorCode(response)).toBe('PRIVACY_NOTICE_OUTDATED');
    const email = String(body['email']);
    const saved = await scenario.inTenant((tx) =>
      tx.privacyRequest.count({ where: { requesterEmail: email } }),
    );
    expect(saved).toBe(0);
  }
});

it('la ficha no presenta como mostrado un texto anterior a B11 y exige permiso', async () => {
  const officer = await scenario.officer();
  const policy = await scenario.inTenant((tx) =>
    tx.privacyNotice.findFirstOrThrow({ where: { key: 'privacy_policy' } }),
  );
  const { row } = await stored((await scenario.filePublic()).code);
  await tenantScope(
    scenario.db,
    scenario.tenant.id,
  )((tx) =>
    tx.privacyRequest.update({ where: { id: row.id }, data: { privacyNoticeId: policy.id } }),
  );
  expect((await scenario.privacyRequest(officer, row.id)).privacy_notice).toBeNull();
  const sales = await scenario.person('comercial', ['COMERCIAL']);
  expect((await scenario.get(`${REQUESTS}/${row.id}`, sales.session)).status).toBe(403);
});

it('el aviso del portal no se entrega sin sesión ni a una cuenta interna', async () => {
  const path = '/v1/portal/me/privacy-requests/notice';
  expect((await request(scenario.app.getHttpServer()).get(path)).status).toBe(401);
  const officer = await scenario.officer();
  expect((await scenario.get(path, officer.session)).status).toBe(403);
});
