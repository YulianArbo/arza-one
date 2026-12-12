import {
  entryListResponseSchema,
  publicEntryListResponseSchema,
  publicEntrySchema,
  type EntryKind,
} from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { bogotaToday } from '../../../src/modules/core/index.js';
import { auditActions, errorCode } from '../iam/support/iam-fixtures.js';
import { availableFile } from '../hr/support/people-fixture.js';
import { organizationBody } from '../party/support/party-scenario.js';
import { getImage, uploadImage } from '../support/image-steps.js';
import {
  approvedEntry,
  createEntry,
  entryStep,
  newsBody,
  projectBody,
  publishEntry,
} from './support/entry-fixture.js';
import { SiteScenario } from './support/site-scenario.js';

// Proyectos y noticias del sitio (B49, E6): aprobación por otra persona, autorización del cliente,
// publicación programada, retiro inmediato, permiso denegado, aislamiento y auditoría.

const scenario = new SiteScenario('sitio contenidos');
const DAY = 24 * 60 * 60 * 1000;

async function staff(tenantId = scenario.tenant.id) {
  const [writer, boss] = await Promise.all([
    scenario.person('redactor', ['COMERCIAL'], { tenantId }),
    scenario.person('aprobador', ['DIRECCION'], { tenantId }),
  ]);
  return { writer, boss };
}

async function publicSlugs(kind: EntryKind): Promise<string[]> {
  const response = await scenario.publicGet(`entries?kind=${kind}`);
  expect(response.status, response.text).toBe(200);
  return publicEntryListResponseSchema.parse(response.body).data.map((entry) => entry.slug);
}

/** Imagen WebP mínima: solo su encabezado, que es lo que reconoce la plataforma. */
function sampleWebp() {
  const content = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x1a, 0, 0, 0]),
    Buffer.from('WEBPVP8L'),
    Buffer.alloc(18, 1),
  ]);
  return { name: 'Portada.webp', type: 'image/webp', content };
}

describe('ciclo de publicación', () => {
  it('se ve solo después de aprobar y publicar, y al retirarlo desaparece', async () => {
    const f = await staff();
    const body = newsBody();
    const id = await createEntry(scenario, f.writer, body);
    expect(await publicSlugs('news')).not.toContain(body.slug);
    await entryStep(scenario, f.writer, { id, version: 1 }, 'submit');
    const early = await publishEntry(scenario, f.boss, { id, version: 2 });
    expect(early.status).toBe(409);
    await entryStep(scenario, f.boss, { id, version: 2 }, 'approve');
    expect((await scenario.publicGet(`entries/news/${body.slug}`)).status).toBe(404);
    expect((await publishEntry(scenario, f.boss, { id, version: 3 })).status).toBe(204);
    const seen = await scenario.publicGet(`entries/news/${body.slug}`);
    expect(publicEntrySchema.parse(seen.body)).toMatchObject({ id, category: 'update' });
    expect((await scenario.publicGet(`entries/project/${body.slug}`)).status).toBe(404);
    expect((await scenario.publicGet(`entries/otra/${body.slug}`)).status).toBe(404);
    await entryStep(scenario, f.boss, { id, version: 4 }, 'withdraw');
    expect(await publicSlugs('news')).not.toContain(body.slug);
    expect((await entryStep(scenario, f.writer, { id, version: 5 }, 'reopen')).status).toBe(204);
    expect(await auditActions(scenario.db, scenario.tenant.id, id)).toEqual([
      'web.entry.create:success',
      'web.entry.submit:success',
      'web.entry.approve:success',
      'web.entry.publish:success',
      'web.entry.withdraw:success',
      'web.entry.reopen:success',
    ]);
  });

  it('una publicación programada no aparece antes de su fecha', async () => {
    const f = await staff();
    const body = newsBody();
    const id = await approvedEntry(scenario, f, body);
    const at = new Date(scenario.clock.now().getTime() + DAY).toISOString();
    expect((await publishEntry(scenario, f.boss, { id, version: 3 }, at)).status).toBe(204);
    expect(await publicSlugs('news')).not.toContain(body.slug);
    expect((await scenario.publicGet(`entries/news/${body.slug}`)).status).toBe(404);
    scenario.clock.advance(DAY + 1000);
    expect(await publicSlugs('news')).toContain(body.slug);
  });
});

describe('aprobación', () => {
  it('nadie aprueba lo que creó ni lo que editó, y lo enviado ya no se edita', async () => {
    const [writer, editor] = await Promise.all([
      scenario.person('oficial-uno', ['OFICIAL_DATOS']),
      scenario.person('oficial-dos', ['OFICIAL_DATOS']),
    ]);
    const body = newsBody();
    const id = await createEntry(scenario, writer, body);
    const path = `/v1/site/entries/${id}`;
    expect((await scenario.patch(path, editor.session, body, 1)).status).toBe(204);
    expect((await scenario.patch(path, editor.session, body, 1)).status).toBe(409);
    await entryStep(scenario, writer, { id, version: 2 }, 'submit');
    expect((await scenario.patch(path, editor.session, body, 3)).status).toBe(409);
    for (const person of [writer, editor]) {
      const own = await entryStep(scenario, person, { id, version: 3 }, 'approve');
      expect(errorCode(own)).toBe('SITE_SELF_APPROVAL');
    }
    const { boss } = await staff();
    expect((await entryStep(scenario, boss, { id, version: 2 }, 'approve')).status).toBe(409);
    expect((await entryStep(scenario, boss, { id, version: 3 }, 'reject')).status).toBe(204);
  });
});

describe('proyecto de un cliente', () => {
  it('sin autorización adjunta no hay enlace que entregar', async () => {
    const { writer } = await staff();
    const id = await createEntry(scenario, writer);
    const link = `/v1/site/entries/${id}/authorization/download-link`;
    expect((await scenario.post(link, writer.session, {})).status).toBe(404);
  });

  it('el proyecto de un cliente exige su autorización con fecha y documento', async () => {
    const f = await staff();
    const client = await scenario.create('/v1/parties', f.writer, organizationBody());
    const body = projectBody({ client_party_id: client });
    const id = await createEntry(scenario, f.writer, body);
    await entryStep(scenario, f.writer, { id, version: 1 }, 'submit');
    const missing = await entryStep(scenario, f.boss, { id, version: 2 }, 'approve');
    expect(missing.status).toBe(422);
    await entryStep(scenario, f.boss, { id, version: 2 }, 'reject');
    const complete = {
      ...body,
      client_authorized_on: bogotaToday(scenario.clock.now()),
      client_authorization_file_id: await availableFile(scenario, f.writer),
    };
    const saved = await scenario.patch(`/v1/site/entries/${id}`, f.writer.session, complete, 3);
    expect(saved.status, saved.text).toBe(204);
    await entryStep(scenario, f.writer, { id, version: 4 }, 'submit');
    const link = `/v1/site/entries/${id}/authorization/download-link`;
    expect((await scenario.post(link, f.boss.session, {})).status).toBe(201);
    expect((await entryStep(scenario, f.boss, { id, version: 5 }, 'approve')).status).toBe(204);
    expect((await publishEntry(scenario, f.boss, { id, version: 6 })).status).toBe(204);
    const list = await scenario.get('/v1/site/entries?kind=project', f.boss.session);
    const row = entryListResponseSchema.parse(list.body).data.find((entry) => entry.id === id);
    expect(row?.client?.id).toBe(client);
    const seen = await scenario.publicGet(`entries/project/${body.slug}`);
    expect(JSON.stringify(seen.body)).not.toContain(client);
  });
});

describe('contenido que no se acepta', () => {
  it('cliente, documento, fecha, dirección o clase que no corresponden', async () => {
    const { writer, boss } = await staff();
    const provider = await scenario.create(
      '/v1/parties',
      writer,
      organizationBody({ roles: ['supplier'] }),
    );
    const post = (body: object) => scenario.post('/v1/site/entries', writer.session, body);
    expect((await post(projectBody({ client_party_id: provider }))).status).toBe(422);
    const foreign = await availableFile(scenario, boss);
    expect((await post(projectBody({ client_authorization_file_id: foreign }))).status).toBe(422);
    expect((await post(projectBody({ client_authorized_on: '2099-01-01' }))).status).toBe(422);
    expect((await post(newsBody({ category: null }))).status).toBe(422);
    const body = newsBody();
    const id = await createEntry(scenario, writer, body);
    expect(errorCode(await post(body))).toBe('SITE_SLUG_TAKEN');
    const path = `/v1/site/entries/${id}`;
    expect((await scenario.patch(path, writer.session, projectBody(), 1)).status).toBe(422);
    const second = await createEntry(scenario, writer);
    const repeated = await scenario.patch(`/v1/site/entries/${second}`, writer.session, body, 1);
    expect(errorCode(repeated)).toBe('SITE_SLUG_TAKEN');
  });
});

describe('imagen principal', () => {
  it('pasa por el antivirus y solo es pública mientras el contenido está publicado', async () => {
    const f = await staff();
    const uploads = '/v1/site/entries/uploads';
    const pending = await uploadImage(scenario, f.writer, uploads, { scan: false });
    const image = { image_alt: 'Equipo de trabajo ficticio' };
    const waiting = newsBody({ ...image, image_file_id: pending });
    const early = await scenario.post('/v1/site/entries', f.writer.session, waiting);
    expect(errorCode(early)).toBe('IMAGE_SCANNING');
    const fileId = await uploadImage(scenario, f.writer, uploads, { file: sampleWebp() });
    const stolen = newsBody({ ...image, image_file_id: fileId });
    const other = await scenario.person('otro-redactor', ['COMERCIAL']);
    expect((await scenario.post('/v1/site/entries', other.session, stolen)).status).toBe(422);
    const id = await approvedEntry(scenario, f, stolen);
    const path = `/v1/site/entries/${id}/image`;
    const shown = await getImage(scenario, path, f.boss.session);
    expect([shown.status, shown.headers['content-type']]).toEqual([200, 'image/webp']);
    expect((await scenario.publicGet(`entries/${id}/image`)).status).toBe(404);
    await publishEntry(scenario, f.boss, { id, version: 3 });
    expect((await scenario.publicGet(`entries/${id}/image`)).status).toBe(200);
    const plain = await createEntry(scenario, f.writer);
    expect((await scenario.get(`/v1/site/entries/${plain}/image`, f.writer.session)).status).toBe(
      404,
    );
  });
});

describe('permisos y aislamiento', () => {
  it('quien redacta no aprueba, quien no tiene permiso no entra y cada empresa ve lo suyo', async () => {
    const f = await staff();
    const worker = await scenario.person('colaborador', ['COLABORADOR']);
    const id = await createEntry(scenario, f.writer);
    expect((await entryStep(scenario, f.writer, { id, version: 1 }, 'approve')).status).toBe(403);
    expect((await publishEntry(scenario, f.writer, { id, version: 1 })).status).toBe(403);
    const list = '/v1/site/entries?kind=news';
    expect((await scenario.get(list, worker.session)).status).toBe(403);
    expect((await scenario.post('/v1/site/entries', f.boss.session, newsBody())).status).toBe(403);
    const foreign = await staff(scenario.otherTenant.id);
    const theirs = newsBody();
    const theirId = await approvedEntry(scenario, foreign, theirs);
    await publishEntry(scenario, foreign.boss, { id: theirId, version: 3 });
    expect(await publicSlugs('news')).not.toContain(theirs.slug);
    const mine = entryListResponseSchema.parse((await scenario.get(list, f.writer.session)).body);
    expect(mine.data.map((entry) => entry.id)).not.toContain(theirId);
    expect((await entryStep(scenario, foreign.writer, { id, version: 1 }, 'submit')).status).toBe(
      404,
    );
  });
});
