import { siteCreatedResponseSchema, type SaveEntry } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';

// Proyectos y noticias ficticios para las pruebas (B49, E6).

type EntryBody = Partial<SaveEntry> & { readonly slug: string };

export function newsBody(overrides: Partial<SaveEntry> = {}): EntryBody {
  return {
    kind: 'news',
    slug: `noticia-${uuidv7().slice(-10)}`,
    title: 'Noticia de prueba',
    summary: 'Resumen de la noticia de prueba.',
    body: 'Texto de la noticia de prueba.\n\n## Detalle\n\n- Un punto.',
    category: 'update',
    ...overrides,
  };
}

export function projectBody(overrides: Partial<SaveEntry> = {}): EntryBody {
  return newsBody({
    kind: 'project',
    slug: `proyecto-${uuidv7().slice(-10)}`,
    title: 'Proyecto de prueba',
    category: null,
    ...overrides,
  });
}

/** Un paso del ciclo con la versión que se vio; devuelve la petición. */
export function entryStep(
  s: AccessScenario,
  person: Person,
  target: { readonly id: string; readonly version: number },
  step: 'submit' | 'reopen' | 'approve' | 'reject' | 'withdraw',
): request.Test {
  const group = step === 'submit' || step === 'reopen' ? 'edit' : 'review';
  return s
    .post(`/v1/site/entries/${target.id}/actions/${group}`, person.session, { step })
    .set('If-Match', `"${String(target.version)}"`);
}

export function publishEntry(
  s: AccessScenario,
  person: Person,
  target: { readonly id: string; readonly version: number },
  publishAt: string | null = null,
): request.Test {
  return s
    .post(`/v1/site/entries/${target.id}/actions/publish`, person.session, {
      publish_at: publishAt,
    })
    .set('If-Match', `"${String(target.version)}"`);
}

export async function createEntry(
  s: AccessScenario,
  person: Person,
  body: object = newsBody(),
): Promise<string> {
  const response = await s.post('/v1/site/entries', person.session, body);
  if (response.status !== 201) throw new Error(response.text);
  return siteCreatedResponseSchema.parse(response.body).id;
}

/** Crea, envía a revisión y aprueba: queda en la versión 3, listo para publicar. */
export async function approvedEntry(
  s: AccessScenario,
  staff: { readonly writer: Person; readonly boss: Person },
  body: object = newsBody(),
): Promise<string> {
  const id = await createEntry(s, staff.writer, body);
  const sent = await entryStep(s, staff.writer, { id, version: 1 }, 'submit');
  if (sent.status !== 204) throw new Error(sent.text);
  const approved = await entryStep(s, staff.boss, { id, version: 2 }, 'approve');
  if (approved.status !== 204) throw new Error(approved.text);
  return id;
}
