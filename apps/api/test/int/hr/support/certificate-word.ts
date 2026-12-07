import { createdResponseSchema } from '@arza/contracts';
import { expect } from 'vitest';

import { CHECKLIST_DATA, type FormScenario } from '../../doc/support/form-scenario.js';
import { wordTemplate } from '../../doc/support/word-template.js';
import type { Person } from '../../iam/support/access-scenario.js';

// El Word oficial del certificado laboral FT-GTH-096, publicado como lo hace Calidad.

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

/** Publica FT-GTH-096 con un Word de prueba: sin él no se expiden certificados. */
export async function publishCertificateWord(
  scenario: FormScenario,
  text = 'Cabecera oficial de prueba {numero} / {nombre} / {salario}',
): Promise<void> {
  const author = await scenario.quality('certificado-word');
  const approver = await scenario.quality('certificado-aprueba');
  const source = wordTemplate(text);
  const document = await scenario.createDocument(author, {
    source_file_id: await scenario.sourceFile(author, source),
  });
  await scenario.render((await scenario.latest(author, document)).id);
  await publishWordVersion(scenario, author, approver, document);
  const created = await scenario.post('/v1/output-templates/from-document', author.session, {
    document_id: document,
    code: 'FT-GTH-096',
  });
  expect(created.status, created.text).toBe(201);
  const output = createdResponseSchema.parse(created.body).id;
  const published = await scenario
    .post('/v1/output-templates/' + output + '/actions/publish', author.session)
    .set('If-Match', '"1"');
  expect(published.status, published.text).toBe(204);
  const template = await scenario.publishedTemplate(author, 'FT-GTH-096');
  const templateId = await scenario.publishNewVersion(author, template, {
    output_template_id: output,
  });
  const manual = await scenario.post('/v1/form-records', author.session, {
    template_id: templateId,
    data: {},
  });
  expect(manual.status, manual.text).toBe(404);
}
