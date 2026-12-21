import {
  downloadLinkResponseSchema,
  myWorkRulesSchema,
  workRulesSettingSchema,
} from '@arza/contracts';
import { expect, it } from 'vitest';

import { putAs } from '../ai/support/ai-fixture.js';
import { created, documentBody, quality } from '../audit/support/doc-sgc-steps.js';
import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  chooseRules,
  designatedRules,
  documentCode,
  MY_WORK_RULES,
  WORK_RULES,
} from './support/work-rules-fixture.js';

// Reglamento interno en «Mi perfil» (ajuste del 20/12/2026): Talento humano o la Dirección lo
// escogen por su código; todo colaborador interno lo ve, abre el PDF y confirma la lectura, aunque
// el documento sea de otro proceso. El portal y las otras empresas no lo ven.

const s = new AccessScenario('reglamento interno en mi perfil');

async function mine(person: Person) {
  const response = await s.get(MY_WORK_RULES, person.session);
  expect(response.status, response.text).toBe(200);
  return myWorkRulesSchema.parse(response.body);
}

it('el colaborador ve el reglamento vigente, abre el PDF y confirma la lectura una vez', async () => {
  const { worker, documentId, code } = await designatedRules(s, 'flujo');
  const before = await mine(worker);
  expect(before.document).toMatchObject({ id: documentId, code });
  expect(before.version).toMatchObject({ pdf_ready: true });
  expect(before.version?.published_at).not.toBeNull();
  expect(before.acknowledged_at).toBeNull();

  const link = await s.post(`${MY_WORK_RULES}/download-link`, worker.session);
  expect(link.status, link.text).toBe(200);
  expect(downloadLinkResponseSchema.parse(link.body).url).toMatch(/^https?:\/\//u);

  await s.post(`${MY_WORK_RULES}/actions/acknowledge`, worker.session).expect(204);
  await s.post(`${MY_WORK_RULES}/actions/acknowledge`, worker.session).expect(204);
  expect((await mine(worker)).acknowledged_at).not.toBeNull();
  const confirmations = await s.inTenant((tx) =>
    tx.docAcknowledgement.count({ where: { documentId, userId: worker.id } }),
  );
  expect(confirmations).toBe(1);
  const audited = await s.inTenant((tx) =>
    tx.auditEvent.count({
      where: { action: 'doc.acknowledgement.confirm', actorId: worker.id },
    }),
  );
  expect(audited).toBe(1);
});

it('solo Talento humano y la Dirección escogen el reglamento; el colaborador no', async () => {
  const { worker, hr, code } = await designatedRules(s, 'permisos');
  expect((await s.get(WORK_RULES, worker.session)).status).toBe(403);
  expect((await putAs(s, WORK_RULES, worker, { code })).status).toBe(403);
  const setting = workRulesSettingSchema.parse((await s.get(WORK_RULES, hr.session)).body);
  expect(setting.document?.code).toBe(code);
  const director = await s.person('rit-direccion', ['DIRECCION']);
  expect((await chooseRules(s, director, code)).status).toBe(204);
  expect((await chooseRules(s, director, 'NO-EXISTE-999')).status).toBe(404);
  expect((await putAs(s, WORK_RULES, director, { code })).status).toBe(409);
});

it('un usuario del portal de clientes no ve el reglamento', async () => {
  await designatedRules(s, 'portal');
  const client = await s.person('rit-cliente', ['CLIENTE_ADMIN']);
  expect((await s.get(MY_WORK_RULES, client.session)).status).toBe(403);
  expect((await s.post(`${MY_WORK_RULES}/download-link`, client.session)).status).toBe(403);
});

it('otra empresa no ve ni puede escoger el reglamento de esta', async () => {
  const { code } = await designatedRules(s, 'aislamiento');
  const tenantId = s.otherTenant.id;
  const stranger = await s.person('rit-otra-colab', ['COLABORADOR'], { tenantId });
  expect(await mine(stranger)).toEqual({ document: null, version: null, acknowledged_at: null });
  expect((await s.post(`${MY_WORK_RULES}/download-link`, stranger.session)).status).toBe(404);
  const otherHr = await s.person('rit-otra-th', ['TALENTO_HUMANO'], { tenantId });
  expect((await putAs(s, WORK_RULES, otherHr, { code })).status).toBe(404);
});

it('un documento restringido no se muestra ni se puede escoger', async () => {
  const { worker, hr } = await designatedRules(s, 'restringido');
  const author = await quality(s, 'rit-restringido');
  const body = { ...(await documentBody(s, author)), classification: 'restricted' };
  const restrictedId = await created(s.post('/v1/documents', author.session, body));
  const restrictedCode = await documentCode(s, restrictedId);
  expect((await chooseRules(s, hr, restrictedCode)).status).toBe(404);
  await s.inTenant((tx) =>
    tx.hrWorkRulesSetting.updateMany({ data: { documentId: restrictedId } }),
  );
  expect((await mine(worker)).document).toBeNull();
  expect((await s.post(`${MY_WORK_RULES}/actions/acknowledge`, worker.session)).status).toBe(404);
});
