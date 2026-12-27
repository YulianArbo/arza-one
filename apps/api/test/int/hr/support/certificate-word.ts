import { createdResponseSchema } from '@arza/contracts';
import { expect } from 'vitest';

import { CHECKLIST_DATA, type FormScenario } from '../../doc/support/form-scenario.js';
import { wordTemplate } from '../../doc/support/word-template.js';
import type { Person } from '../../iam/support/access-scenario.js';

// El Word oficial de un formato, publicado como lo hace Calidad: el documento controlado, su
// plantilla de Word y, si la plataforma lo llena, la versión del formato que la usa.

async function publishWordVersion(
  scenario: FormScenario,
  author: Person,
  reviewer: Person,
  document: string,
): Promise<void> {
  const latest = () => scenario.latest(reviewer, document);
  const version = await latest();
  expect((await scenario.step(author, version, 'submit')).status).toBe(204);
  const checklist = await scenario.fill(reviewer, 'FT-SGC-002', CHECKLIST_DATA, {
    type: 'doc_version',
    id: version.id,
  });
  expect((await scenario.recordStep(reviewer, checklist, 'submit')).status).toBe(204);
  expect((await scenario.step(reviewer, await latest(), 'approve')).status).toBe(204);
  const director = await scenario.director();
  expect((await scenario.step(director, await latest(), 'approve')).status).toBe(204);
  expect((await scenario.step(reviewer, await latest(), 'publish')).status).toBe(204);
}

export interface PublishedWord {
  readonly author: Person;
  readonly document: string;
  readonly output: string;
}

/** Publica el documento controlado y su plantilla de Word con ese código. */
export async function publishOfficialWord(
  scenario: FormScenario,
  code: string,
  text: string,
): Promise<PublishedWord> {
  const author = await scenario.quality(`word-${code.toLowerCase()}`);
  const approver = await scenario.quality(`aprueba-${code.toLowerCase()}`);
  const document = await scenario.createDocument(author, {
    source_file_id: await scenario.sourceFile(author, wordTemplate(text)),
  });
  await scenario.render((await scenario.latest(author, document)).id);
  await publishWordVersion(scenario, author, approver, document);
  return { author, document, output: await publishWordOutput(scenario, author, document, code) };
}

/** Copia el Word vigente del documento a una plantilla de salida y la publica. */
export async function publishWordOutput(
  scenario: FormScenario,
  author: Person,
  document: string,
  code: string,
): Promise<string> {
  const created = await scenario.post('/v1/output-templates/from-document', author.session, {
    document_id: document,
    code,
  });
  expect(created.status, created.text).toBe(201);
  const output = createdResponseSchema.parse(created.body).id;
  const published = await scenario
    .post('/v1/output-templates/' + output + '/actions/publish', author.session)
    .set('If-Match', '"1"');
  expect(published.status, published.text).toBe(204);
  return output;
}

/** Además, la versión del formato que la plataforma llena con ese Word: nadie la llena a mano. */
export async function publishPrivateForm(
  scenario: FormScenario,
  code: string,
  text: string,
): Promise<Person> {
  const { author, output } = await publishOfficialWord(scenario, code, text);
  const template = await scenario.publishedTemplate(author, code);
  const templateId = await scenario.publishNewVersion(author, template, {
    output_template_id: output,
  });
  const manual = await scenario.post('/v1/form-records', author.session, {
    template_id: templateId,
    data: {},
  });
  expect(manual.status, manual.text).toBe(404);
  return author;
}

/** Publica FT-GTH-096 con un Word de prueba: sin él no se expiden certificados. */
export async function publishCertificateWord(
  scenario: FormScenario,
  text = 'Cabecera oficial de prueba {numero} / {nombre} / {salario}',
): Promise<void> {
  await publishPrivateForm(scenario, 'FT-GTH-096', text);
}
