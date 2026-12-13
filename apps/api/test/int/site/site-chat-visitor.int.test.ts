import { siteAnswerSchema } from '@arza/contracts';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { reserveVisitorUse } from '../../../src/modules/ai/infrastructure/site-visitor-quota.js';
import { VALKEY } from '../../../src/platform/valkey/valkey.module.js';
import { enable } from '../ai/support/ai-fixture.js';
import { WEB_ORIGIN, freshIp } from '../iam/support/iam-fixtures.js';
import { approvedEntry, newsBody, publishEntry } from './support/entry-fixture.js';
import { SiteScenario } from './support/site-scenario.js';

// Tope diario de respuestas con IA por visitante del chat público (hallazgo C1 de la revisión del
// 13/12/2026): un solo visitante no agota el cupo de la empresa. Datos ficticios.

const scenario = new SiteScenario('sitio chat visitante');
const DAY = 24 * 60 * 60 * 1000;

function valkey(): Redis {
  return scenario.app.get<Redis>(VALKEY);
}

async function askFrom(ip: string, question: string) {
  const response = await request(scenario.app.getHttpServer())
    .post('/v1/public/chat')
    .set('Origin', WEB_ORIGIN)
    .set('X-Forwarded-For', ip)
    .send({ question });
  expect(response.status, response.text).toBe(200);
  return siteAnswerSchema.parse(response.body);
}

async function publishedFaq(): Promise<string> {
  const [writer, boss] = await Promise.all([
    scenario.person('redactor-visitante', ['COMERCIAL']),
    scenario.person('aprobador-visitante', ['DIRECCION']),
  ]);
  const body = newsBody({
    kind: 'faq',
    category: null,
    title: '¿Cómo funciona el ambarometro?',
    summary: 'El ambarometro funciona todos los días.',
  });
  const id = await approvedEntry(scenario, { writer, boss }, body);
  const response = await publishEntry(scenario, boss, { id, version: 3 });
  expect(response.status, response.text).toBe(204);
  return id;
}

describe('tope diario por visitante', () => {
  it('cuenta por empresa, dirección y día, sin guardar la dirección', async () => {
    const ip = freshIp();
    const now = scenario.clock.now();
    const use = { tenantId: scenario.tenant.id, ip, now, limit: 2 };
    expect(await reserveVisitorUse(valkey(), use)).toBe(true);
    expect(await reserveVisitorUse(valkey(), use)).toBe(true);
    expect(await reserveVisitorUse(valkey(), use)).toBe(false);
    expect(await reserveVisitorUse(valkey(), { ...use, ip: freshIp() })).toBe(true);
    expect(await reserveVisitorUse(valkey(), { ...use, tenantId: scenario.otherTenant.id })).toBe(
      true,
    );
    const tomorrow = new Date(now.getTime() + DAY);
    expect(await reserveVisitorUse(valkey(), { ...use, now: tomorrow })).toBe(true);
    const keys = await valkey().keys('arza:ai:site-visitor*');
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.join(' ')).not.toContain(ip);
  });

  it('al pasar el tope sigue respondiendo sin IA y no gasta el cupo de la empresa', async () => {
    const id = await publishedFaq();
    const officer = await scenario.person('oficial-visitante', ['OFICIAL_DATOS']);
    await enable(scenario, officer, ['site_answer']);
    const ip = freshIp();
    expect(await askFrom(ip, '¿Cómo funciona el ambarometro?')).toMatchObject({
      rehearsal: true,
      results: [{ id }],
    });
    const use = { tenantId: scenario.tenant.id, ip, now: scenario.clock.now(), limit: 20 };
    for (let count = 0; count < 19; count += 1) await reserveVisitorUse(valkey(), use);
    expect(await askFrom(ip, '¿Cómo funciona el ambarometro?')).toMatchObject({
      text: null,
      rehearsal: false,
      results: [{ id }],
    });
    expect(await scenario.inTenant((tx) => tx.aiSiteDailyQuota.findMany())).toMatchObject([
      { reserved: 1 },
    ]);
    expect((await askFrom(freshIp(), '¿ambarometro?')).rehearsal).toBe(true);
  });
});
