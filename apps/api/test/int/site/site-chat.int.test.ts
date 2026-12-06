import { siteAnswerSchema, type SaveEntry, type SiteAnswer } from '@arza/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { reserveSiteUse } from '../../../src/modules/ai/infrastructure/site-quota.js';
import { enable } from '../ai/support/ai-fixture.js';
import { WEB_ORIGIN, freshIp, tenantScope } from '../iam/support/iam-fixtures.js';
import {
  approvedEntry,
  createEntry,
  entryStep,
  newsBody,
  publishEntry,
} from './support/entry-fixture.js';
import { SiteScenario } from './support/site-scenario.js';

// Chat público del sitio (B49, E7): solo responde con lo publicado de la empresa del sitio, la IA
// nace apagada y tiene un tope diario, y no queda la pregunta en ninguna parte. Datos ficticios.

const scenario = new SiteScenario('sitio chat');
const DAY = 24 * 60 * 60 * 1000;

async function staff(tenantId = scenario.tenant.id) {
  const [writer, boss] = await Promise.all([
    scenario.person('redactor-chat', ['COMERCIAL'], { tenantId }),
    scenario.person('aprobador-chat', ['DIRECCION'], { tenantId }),
  ]);
  return { writer, boss };
}

function faq(word: string, overrides: Partial<SaveEntry> = {}) {
  return newsBody({
    kind: 'faq',
    category: null,
    title: `¿Cómo funciona el ${word}?`,
    summary: `El ${word} funciona todos los días.`,
    ...overrides,
  });
}

async function published(people: Awaited<ReturnType<typeof staff>>, word: string) {
  const id = await approvedEntry(scenario, people, faq(word));
  const response = await publishEntry(scenario, people.boss, { id, version: 3 });
  expect(response.status, response.text).toBe(204);
  return id;
}

async function ask(question: string): Promise<SiteAnswer> {
  const response = await scenario.public('chat', { question });
  expect(response.status, response.text).toBe(200);
  return siteAnswerSchema.parse(response.body);
}

describe('chat público sin IA', () => {
  it('responde con la pregunta frecuente publicada y no la encuentra al retirarla', async () => {
    const people = await staff();
    const id = await published(people, 'zafirometro');
    const answer = await ask('¿Me explica cómo funciona un zafirometro?');
    expect(answer).toMatchObject({ text: null, rehearsal: false, results: [{ id, kind: 'faq' }] });
    await entryStep(scenario, people.boss, { id, version: 4 }, 'withdraw');
    expect((await ask('¿zafirometro?')).results).toEqual([]);
  });

  it('nunca usa borradores, lo programado, documentos ni contenido de otra empresa', async () => {
    const people = await staff();
    await createEntry(scenario, people.writer, faq('topaciometro'));
    const later = await approvedEntry(scenario, people, faq('topaciometro'));
    const at = new Date(scenario.clock.now().getTime() + DAY).toISOString();
    await publishEntry(scenario, people.boss, { id: later, version: 3 }, at);
    await published(await staff(scenario.otherTenant.id), 'topaciometro');
    expect((await ask('¿Cómo funciona el topaciometro?')).results).toEqual([]);
  });

  it('rechaza preguntas vacías y limita las de un mismo visitante', async () => {
    expect((await scenario.public('chat', { question: 'a' })).status).toBe(422);
    const ip = freshIp();
    const again = () =>
      request(scenario.app.getHttpServer())
        .post('/v1/public/chat')
        .set('Origin', WEB_ORIGIN)
        .set('X-Forwarded-For', ip)
        .send({ question: 'Hola, buenas' });
    for (let count = 0; count < 10; count += 1) expect((await again()).status).toBe(200);
    expect((await again()).status).toBe(429);
  });
});

/** Un uso anterior del chat con IA, para llenar el cupo del día. */
const spent = {
  useCase: 'site_answer',
  provider: 'rehearsal',
  model: 'ensayo-local',
  inputClass: 'public',
  outcome: 'answered',
};

async function expectAnonymousUse(): Promise<void> {
  const rows = await scenario.inTenant((tx) =>
    tx.aiRequest.findMany({ where: { useCase: 'site_answer', redactions: 1 } }),
  );
  expect(rows).toMatchObject([{ userId: null, inputClass: 'public', redactions: 1 }]);
  const events = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: rows[0]?.id ?? '' } }),
  );
  expect(events).toMatchObject([{ action: 'ai.request.create', ip: null }]);
  expect(JSON.stringify([rows, events.map((event) => event.changes)])).not.toContain('rubimetro');
  const reservations = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { action: 'ai.site_quota.reserve' } }),
  );
  expect(reservations).toMatchObject([{ ip: null }]);
}

async function expectQuotaIsolated(): Promise<void> {
  const quota = await scenario.inTenant((tx) => tx.aiSiteDailyQuota.findMany());
  expect(quota).toMatchObject([{ reserved: 200 }]);
  const otherQuota = await tenantScope(
    scenario.db,
    scenario.otherTenant.id,
  )((tx) => tx.aiSiteDailyQuota.findMany());
  expect(otherQuota).toEqual([]);
}

async function expectQuotaResets(id: string): Promise<void> {
  scenario.clock.advance(DAY);
  const answer = await ask('¿Cómo funciona el rubimetro?');
  expect(answer.rehearsal).toBe(true);
  expect(answer.results.some((result) => result.id === id)).toBe(true);
  expect(await scenario.inTenant((tx) => tx.aiSiteDailyQuota.findMany())).toMatchObject([
    { reserved: 1 },
  ]);
}

describe('chat público con IA', () => {
  it('redacta con lo publicado, registra el uso sin persona y respeta el tope del día', async () => {
    const id = await published(await staff(), 'rubimetro');
    const officer = await scenario.person('oficial-chat', ['OFICIAL_DATOS']);
    await enable(scenario, officer, ['site_answer']);
    await scenario.inTenant((tx) =>
      tx.aiRequest.createMany({
        data: Array.from({ length: 198 }, () => ({ ...spent, tenantId: scenario.tenant.id })),
      }),
    );
    const answer = await ask('¿Cómo funciona el rubimetro? Escríbame a ana@ejemplo.test');
    expect(answer).toMatchObject({ rehearsal: true, results: [{ id }] });
    expect(answer.text).toContain('rubimetro');
    expect(answer.text).not.toMatch(/\[F\d/u);
    await expectAnonymousUse();
    const results = await Promise.all([
      ask('¿Cómo funciona el rubimetro?'),
      ask('¿Cómo funciona el rubimetro?'),
    ]);
    expect(results.filter((result) => result.rehearsal)).toHaveLength(1);
    expect(results.find((result) => !result.rehearsal)).toMatchObject({
      text: null,
      results: [{ id }],
    });
    await expectQuotaIsolated();
    expect(await ask('¿Cómo funciona el rubimetro?')).toMatchObject({
      text: null,
      results: [{ id }],
    });
    await expectQuotaResets(id);
  });

  it('conserva una reserva sin respuesta durante el día', async () => {
    const tenant = scenario.otherTenant.id;
    const inOtherTenant = tenantScope(scenario.db, tenant);
    const now = scenario.clock.now();
    expect(await inOtherTenant((tx) => reserveSiteUse(tx, tenant, now, 1))).toBe(true);
    expect(await inOtherTenant((tx) => reserveSiteUse(tx, tenant, now, 1))).toBe(false);
  });
});
