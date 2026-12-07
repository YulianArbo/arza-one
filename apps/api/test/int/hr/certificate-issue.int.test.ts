import {
  OFFBOARDING_ITEMS,
  employmentCertificateListSchema,
  hrCreatedResponseSchema,
  publicCertificateSchema,
} from '@arza/contracts';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { addDays, bogotaToday, fromCalendarDate } from '../../../src/modules/core/index.js';
import { mailRetireeCertificates } from '../../../src/modules/hr/index.js';
import type { CertificateMail } from '../../../src/modules/hr/application/certificate-mail.js';
import { APP_URL } from '../crm/support/quote-scenario.js';
import { FormScenario } from '../doc/support/form-scenario.js';
import type { Person } from '../iam/support/access-scenario.js';
import { WEB_ORIGIN, freshIp } from '../iam/support/iam-fixtures.js';
import { apiDatabase } from '../support/integration-database.js';
import { publishCertificateWord } from './support/certificate-word.js';
import { staffFixture } from './support/people-fixture.js';

// Expedición directa y certificados del personal retirado (B51, E5.1, decisiones 33 a 35).

const scenario = new FormScenario('certificados expedidos');
const mails: CertificateMail[] = [];
let ready: Promise<void> | undefined;

function prepared(): Promise<void> {
  ready ??= (async () => {
    await scenario.seed();
    await publishCertificateWord(scenario);
  })();
  return ready;
}

async function mailWork(): Promise<number> {
  const mailer = {
    send: (mail: CertificateMail): Promise<void> => {
      mails.push(mail);
      return Promise.resolve();
    },
  };
  const deps = { database: apiDatabase(), clock: scenario.clock, mailer, appUrl: APP_URL };
  return (await mailRetireeCertificates(deps)).mailed;
}

function publicCall(path: 'open' | 'document', token: string): request.Test {
  return request(scenario.app.getHttpServer())
    .post(`/v1/public/hr/certificates/${path}`)
    .set('Origin', WEB_ORIGIN)
    .set('X-Forwarded-For', freshIp())
    .set('User-Agent', 'Navegador de prueba')
    .send({ token });
}

async function recordData(id: string): Promise<unknown> {
  const record = await scenario.inTenant((tx) =>
    tx.docFormRecord.findFirstOrThrow({
      where: { entityType: 'hr_employee_certificate', entityId: id },
    }),
  );
  return record.data;
}

async function issued(path: string, hr: Person, body: object): Promise<string> {
  const response = await scenario.post(path, hr.session, body);
  expect(response.status, response.text).toBe(201);
  return hrCreatedResponseSchema.parse(response.body).id;
}

/** La ficha queda retirada ayer, con su retiro todavía en curso. */
async function retire(employeeId: string): Promise<string> {
  const lastDay = addDays(bogotaToday(scenario.clock.now()), -1);
  const checklist = Object.keys(OFFBOARDING_ITEMS).map((item) => ({
    item,
    responsible_id: null,
    done_on: null,
    done_by: null,
    note: null,
  }));
  return scenario.inTenant(async (tx) => {
    const employee = await tx.hrEmployee.update({
      where: { id: employeeId },
      data: { status: 'terminated', terminationDate: fromCalendarDate(lastDay) },
    });
    await tx.party.update({
      where: { id: employee.partyId },
      data: { email: `retirada-${uuidv7().slice(-6)}@ficticio.test` },
    });
    const row = await tx.hrOffboarding.create({
      data: {
        tenantId: scenario.tenant.id,
        employeeId,
        reason: 'resignation',
        lastDay: fromCalendarDate(lastDay),
        checklist,
        requestKey: uuidv7(),
      },
    });
    return row.id;
  });
}

it('expide sin solicitud al colaborador activo y le niega a quien no gestiona', async () => {
  await prepared();
  const { hr, worker, peer, workerEmployeeId } = await staffFixture(scenario, 'cer-directo');
  const path = `/v1/hr/employees/${workerEmployeeId}/certificates`;
  const body = { include_salary: false, addressee: 'Banco Ficticio S.A.' };
  expect((await scenario.post(path, worker.session, body)).status).toBe(403);
  const outsider = await scenario.person('cer-otra-th', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await scenario.post(path, outsider.session, body)).status).toBe(404);
  const id = await issued(path, hr, body);
  expect(await recordData(id)).toMatchObject({
    vinculacion: 'labora',
    solicitado_por: 'Colaborador',
    destinatario: 'Banco Ficticio S.A.',
  });
  const list = employmentCertificateListSchema.parse((await scenario.get(path, hr.session)).body);
  expect(list.data).toMatchObject([
    { id, origin: 'direct', delivery: 'account', past: false, status: 'issued' },
  ]);
  const own = await scenario.get('/v1/hr/me/certificates', worker.session);
  expect(employmentCertificateListSchema.parse(own.body).data.map((c) => c.id)).toEqual([id]);
  await scenario.renderPdfs();
  await scenario.renderPdfs();
  const link = await scenario.post(`${path}/${id}/download-link`, hr.session);
  expect(link.status, link.text).toBe(200);
  expect((await scenario.post(`${path}/${id}/download-link`, peer.session)).status).toBe(403);
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.count({ where: { action: 'hr.employment_certificate.issue', entityId: id } }),
  );
  expect(audit).toBe(1);
});

async function assertRetireeCertificate(id: string, path: string, hr: Person): Promise<void> {
  expect(await recordData(id)).toMatchObject({
    vinculacion: 'laboró',
    solicitado_por: 'Terminación del contrato',
    destinatario: 'A quien interese',
    fecha_fin: addDays(bogotaToday(scenario.clock.now()), -1),
  });
  const list = employmentCertificateListSchema.parse((await scenario.get(path, hr.session)).body);
  expect(list.data).toMatchObject([
    { id, origin: 'offboarding', delivery: 'email', past: true, mailed_at: null },
  ]);
}

async function openedLink(): Promise<string> {
  const mail = mails.at(-1);
  const token = /#token=([\w-]+)/u.exec(mail?.text ?? '')?.[1];
  if (token === undefined) throw new Error('El correo no trae el enlace');
  const opened = await publicCall('open', token);
  expect(opened.status, opened.text).toBe(200);
  expect(publicCertificateSchema.parse(opened.body).code).toMatch(/^CER-\d{4}-\d{4}$/u);
  const pdf = await publicCall('document', token);
  expect(pdf.status, pdf.text).toBe(200);
  expect(pdf.headers['content-type']).toContain('application/pdf');
  return token;
}

it('al retirado: en pasado, marca el retiro y le llega el enlace a su correo personal', async () => {
  await prepared();
  const { hr, workerEmployeeId } = await staffFixture(scenario, 'cer-retirado');
  const offboarding = await retire(workerEmployeeId);
  const path = `/v1/hr/employees/${workerEmployeeId}/certificates`;
  const id = await issued(path, hr, { include_salary: false });
  await assertRetireeCertificate(id, path, hr);
  const row = await scenario.inTenant((tx) =>
    tx.hrOffboarding.findUniqueOrThrow({ where: { id: offboarding } }),
  );
  expect(row.checklist).toContainEqual(
    expect.objectContaining({ item: 'certificate', done_by: hr.id }),
  );
  expect(await mailWork()).toBe(0);
  await scenario.renderPdfs();
  await scenario.renderPdfs();
  expect(await mailWork()).toBe(1);
  expect(await mailWork()).toBe(0);
  const token = await openedLink();
  expect((await publicCall('open', 'x'.repeat(43))).status).toBe(404);
  await scenario.inTenant((tx) =>
    tx.hrEmploymentCertificate.update({
      where: { id },
      data: { linkExpiresAt: new Date(scenario.clock.now().getTime() - 1000) },
    }),
  );
  expect((await publicCall('open', token)).status).toBe(404);
  const downloads = await scenario.inTenant((tx) =>
    tx.auditEvent.count({ where: { action: 'hr.employment_certificate.link_download' } }),
  );
  expect(downloads).toBe(1);
});
