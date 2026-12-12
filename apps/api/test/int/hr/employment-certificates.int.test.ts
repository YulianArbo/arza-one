import { employmentCertificateListSchema, hrCreatedResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { seedNotificationTemplates } from '../../../src/modules/ntf/index.js';
import { publishTenantEvents } from '../../../src/modules/ntf/application/publisher.js';
import { samplePdf } from '../doc/support/file-scenario.js';
import { FormScenario } from '../doc/support/form-scenario.js';
import { wordText } from '../doc/support/word-template.js';
import type { Person } from '../iam/support/access-scenario.js';
import { publishCertificateWord } from './support/certificate-word.js';
import { staffFixture } from './support/people-fixture.js';

const scenario = new FormScenario('certificados laborales');
const PATH = '/v1/hr/me/certificates';

async function assertPrivatePdf(input: {
  id: string;
  quality: Person;
  peer: Person;
  worker: Person;
}): Promise<void> {
  const { id, quality, peer, worker } = input;
  const own = await scenario.get(PATH, worker.session);
  expect(own.status, own.text).toBe(200);
  expect(employmentCertificateListSchema.parse(own.body).data).toMatchObject([
    { id, status: 'issued', pdf_status: 'ready', include_salary: true },
  ]);
  const record = await scenario.inTenant((tx) =>
    tx.docFormRecord.findFirstOrThrow({
      where: { entityId: id, entityType: 'hr_employee_certificate' },
    }),
  );
  expect((await scenario.get('/v1/form-records/' + record.id, quality.session)).status).toBe(404);
  if (record.pdfFileId === null) throw new Error('No se generó el PDF');
  expect((await scenario.get('/v1/files/' + record.pdfFileId, quality.session)).status).toBe(404);
  expect((await scenario.post(PATH + '/' + id + '/download-link', peer.session)).status).toBe(404);
  expect((await scenario.post(PATH + '/' + id + '/download-link', worker.session)).status).toBe(
    200,
  );
}

async function assertNotice(id: string, recipient: Person): Promise<void> {
  const tenantId = scenario.tenant.id;
  const clock = scenario.clock;
  const database = scenario.db;
  await seedNotificationTemplates(database, [tenantId], clock);
  await publishTenantEvents({ database, clock }, tenantId, clock.now());
  const event = await scenario.inTenant((tx) =>
    tx.outboxEvent.findMany({
      where: { eventType: 'doc.employment.certificate.ready' },
    }),
  );
  expect(event.map(({ payload }) => payload)).toEqual([{ certificate_id: id }]);
  const delivered = await scenario.inTenant((tx) =>
    tx.notificationDelivery.findMany({
      where: { templateKey: 'hr_certificate_ready' },
      select: { recipient: true, link: true, body: true },
    }),
  );
  expect(delivered).toHaveLength(1);
  expect(delivered[0]).toMatchObject({
    recipient: recipient.email,
    link: '/app/perfil#certificados-laborales',
  });
  expect(delivered[0]?.body).toContain(
    'puede descargar su certificado en ARZA ONE › Mi perfil › Certificados laborales.',
  );
}

async function issueWithoutSalary(worker: Person, hr: Person, path: string): Promise<void> {
  const payload = { include_salary: false };
  const filed = await scenario.post(PATH, worker.session, payload);
  expect(filed.status, filed.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(filed.body);
  expect((await scenario.post(PATH, worker.session, payload)).status).toBe(409);
  const decision = await scenario
    .post(path + '/' + id + '/actions/decide', hr.session, { decision: 'issue' })
    .set('If-Match', '"1"');
  expect(decision.status, decision.text).toBe(204);
  const list = await scenario.get(path, hr.session);
  expect(list.status, list.text).toBe(200);
  expect(employmentCertificateListSchema.parse(list.body).data).toHaveLength(2);
  const record = await scenario.inTenant((tx) =>
    tx.docFormRecord.findFirstOrThrow({
      where: { entityType: 'hr_employee_certificate', entityId: id },
    }),
  );
  expect(record.data).toMatchObject({ tipo: 'Sin salario' });
  expect(record.data).not.toHaveProperty('salario');
}

it('expide desde el Word, oculta el PDF a terceros y encola un único aviso al quedar listo', async () => {
  await scenario.seed();
  const { worker, peer, hr, workerEmployeeId } = await staffFixture(scenario, 'certificados');
  const quality = await scenario.quality('certificado-lectura');
  const hrPath = '/v1/hr/employees/' + workerEmployeeId + '/certificates';
  const filed = await scenario.post(PATH, worker.session, { include_salary: true });
  expect(filed.status, filed.text).toBe(201);
  const { id } = hrCreatedResponseSchema.parse(filed.body);
  const decide = () =>
    scenario
      .post(hrPath + '/' + id + '/actions/decide', hr.session, { decision: 'issue' })
      .set('If-Match', '"1"');
  expect((await decide()).status).toBe(409);
  expect((await scenario.get(hrPath, peer.session)).status).toBe(403);
  expect((await scenario.get(PATH, peer.session)).body).toEqual({ data: [] });
  await publishCertificateWord(scenario);
  const issued = await decide();
  expect(issued.status, issued.text).toBe(204);
  expect((await decide()).status).toBe(409);
  expect((await scenario.post(PATH + '/' + id + '/download-link', worker.session)).status).toBe(
    409,
  );
  const rendered = await scenario.renderPdfs({
    convertOffice: ({ content }) => {
      expect(wordText(content)).toMatch(/Cabecera oficial de prueba CER-\d{4}-\d{4}/u);
      expect(wordText(content)).toContain('3.500.000,00');
      return Promise.resolve(samplePdf('Certificado laboral ficticio'));
    },
  });
  expect(rendered.records).toBeGreaterThan(0);
  await scenario.renderPdfs();
  await assertPrivatePdf({ id, quality, peer, worker });
  await assertNotice(id, worker);
  await issueWithoutSalary(worker, hr, hrPath);
});
