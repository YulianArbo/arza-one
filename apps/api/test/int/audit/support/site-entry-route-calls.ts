import { createdResponseSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { enable } from '../../ai/support/ai-fixture.js';
import { availableFile } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { organizationBody } from '../../party/support/party-scenario.js';
import {
  approvedEntry,
  createEntry,
  entryStep,
  newsBody,
  projectBody,
  publishEntry,
} from '../../site/support/entry-fixture.js';
import { publicCall, siteCompany } from './care-route-calls.js';

// Rutas de proyectos y noticias del sitio (B49, E6) que escriben, para el recorrido de auditoría.

type RouteCall = (scenario: AccessScenario) => Promise<{ readonly test: request.Test }>;

async function staff(s: AccessScenario) {
  const suffix = uuidv7().slice(-6);
  const writer = await s.person(`redactor-${suffix}`, ['COMERCIAL']);
  const boss = await s.person(`aprobador-${suffix}`, ['DIRECCION']);
  return { writer, boss };
}

export const SITE_ENTRY_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  // El chat público solo escribe cuando la IA participa: deja el registro de ese uso (E7).
  'POST /v1/public/chat': async (s) => {
    await siteCompany(s);
    const people = await staff(s);
    const id = await approvedEntry(s, people, newsBody({ title: 'Horario de esmeraldas' }));
    await publishEntry(s, people.boss, { id, version: 3 });
    const officer = await s.person('oficial-chat', ['OFICIAL_DATOS']);
    await enable(s, officer, ['site_answer']);
    return { test: publicCall(s, 'chat', { question: '¿Qué horario tienen las esmeraldas?' }) };
  },
  'POST /v1/site/entries': async (s) => {
    const { writer } = await staff(s);
    return { test: s.post('/v1/site/entries', writer.session, newsBody()) };
  },
  'POST /v1/site/entries/uploads': async (s) => {
    const { writer } = await staff(s);
    const body = { file_name: 'portada.webp', mime_type: 'image/webp', size_bytes: 2048 };
    return { test: s.post('/v1/site/entries/uploads', writer.session, body) };
  },
  'POST /v1/site/entries/{id}/authorization/download-link': async (s) => {
    const { writer } = await staff(s);
    const client = await s.post('/v1/parties', writer.session, organizationBody());
    const id = await createEntry(
      s,
      writer,
      projectBody({
        client_party_id: createdResponseSchema.parse(client.body).id,
        client_authorization_file_id: await availableFile(s, writer),
      }),
    );
    const path = `/v1/site/entries/${id}/authorization/download-link`;
    return { test: s.post(path, writer.session, {}) };
  },
  'PATCH /v1/site/entries/{id}': async (s) => {
    const { writer } = await staff(s);
    const id = await createEntry(s, writer);
    return { test: s.patch(`/v1/site/entries/${id}`, writer.session, newsBody(), 1) };
  },
  'POST /v1/site/entries/{id}/actions/edit': async (s) => {
    const { writer } = await staff(s);
    const id = await createEntry(s, writer);
    return { test: entryStep(s, writer, { id, version: 1 }, 'submit') };
  },
  'POST /v1/site/entries/{id}/actions/review': async (s) => {
    const people = await staff(s);
    const id = await createEntry(s, people.writer);
    await entryStep(s, people.writer, { id, version: 1 }, 'submit');
    return { test: entryStep(s, people.boss, { id, version: 2 }, 'approve') };
  },
  'POST /v1/site/entries/{id}/actions/publish': async (s) => {
    const people = await staff(s);
    const id = await approvedEntry(s, people);
    return { test: publishEntry(s, people.boss, { id, version: 3 }) };
  },
};
