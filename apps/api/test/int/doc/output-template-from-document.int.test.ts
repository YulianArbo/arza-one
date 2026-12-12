import { createdResponseSchema, outputTemplateSchema } from '@arza/contracts';
import { beforeAll, describe, expect, it } from 'vitest';

import type { Person } from '../iam/support/access-scenario.js';
import { errorCode } from '../iam/support/iam-fixtures.js';
import { SgcScenario } from './support/sgc-scenario.js';
import { wordTemplate } from './support/word-template.js';

// Plantilla maestra desde el Word oficial (B49, E3, decisiones 10 y 11): el borrador lleva una
// copia del Word vigente, el original y su versión no cambian, queda en la auditoría y respeta el
// permiso, la visibilidad del documento y la empresa. Datos ficticios.

const scenario = new SgcScenario('plantilla desde documento');

beforeAll(async () => {
  await scenario.seed();
});

/** Documento del SGC vigente cuyo archivo fuente es un Word. */
async function currentWordDocument(author: Person, word = true): Promise<string> {
  const source = word
    ? await scenario.sourceFile(author, wordTemplate('Certificado laboral', 'Certificado.docx'))
    : await scenario.sourceFile(author);
  const id = await scenario.createDocument(author, { source_file_id: source });
  await scenario.render((await scenario.latest(author, id)).id);
  await scenario.publishLatest(author, await scenario.quality('aprueba'), id);
  return id;
}

function fromDocument(person: Person, body: object) {
  return scenario.post('/v1/output-templates/from-document', person.session, body);
}

async function sourceOf(documentId: string) {
  return scenario.inTenant(async (tx) => {
    const document = await tx.docDocument.findFirstOrThrow({ where: { id: documentId } });
    return tx.docVersion.findFirstOrThrow({
      where: { id: document.currentVersionId ?? '' },
      include: { sourceFile: true },
    });
  });
}

describe('plantilla desde el documento vigente', () => {
  it('copia el Word en un borrador ligado a su origen y el original no cambia', async () => {
    const quality = await scenario.quality('maestra');
    const documentId = await currentWordDocument(quality);
    const before = await sourceOf(documentId);
    const response = await fromDocument(quality, { document_id: documentId, code: 'FT-GTH-096' });
    expect(response.status, response.text).toBe(201);
    const id = createdResponseSchema.parse(response.body).id;
    const view = outputTemplateSchema.parse(
      (await scenario.get(`/v1/output-templates/${id}`, quality.session)).body,
    );
    expect(view).toMatchObject({ code: 'FT-GTH-096', engine: 'docx', status: 'draft' });
    expect(view.source).toMatchObject({
      document_id: documentId,
      version_label: before.versionLabel,
    });
    expect(view.file?.id).not.toBe(before.sourceFileId);
    const after = await sourceOf(documentId);
    expect(after).toMatchObject({
      id: before.id,
      status: 'current',
      version: before.version,
      sourceFileId: before.sourceFileId,
    });
    expect(after.sourceFile.sha256).toBe(before.sourceFile.sha256);
    const copy = await scenario.inTenant((tx) =>
      tx.file.findFirstOrThrow({ where: { id: view.file?.id ?? '' } }),
    );
    expect(copy.sha256).toBe(before.sourceFile.sha256);
    expect(await scenario.auditActions(id)).toContain('doc.output_template.create_from_document');
    const again = await fromDocument(quality, { document_id: documentId, code: 'FT-GTH-096' });
    expect(errorCode(again)).toBe('DOC_OUTPUT_TEMPLATE_NOT_EDITABLE');
  });

  it('solo sirve con una versión vigente en Word', async () => {
    const quality = await scenario.quality('maestra-pdf');
    const documentId = await currentWordDocument(quality, false);
    const response = await fromDocument(quality, { document_id: documentId });
    expect(errorCode(response)).toBe('DOC_OUTPUT_TEMPLATE_INVALID');
  });
});

describe('Word de la plantilla', () => {
  it('otra persona de Calidad descarga el Word de la plantilla; quien solo lee documentos, no', async () => {
    const quality = await scenario.quality('maestra-autora');
    const documentId = await currentWordDocument(quality);
    const created = await fromDocument(quality, { document_id: documentId, code: 'FT-GTH-097' });
    const { id } = createdResponseSchema.parse(created.body);
    const { file } = outputTemplateSchema.parse(
      (await scenario.get(`/v1/output-templates/${id}`, quality.session)).body,
    );
    const link = `/v1/files/${file?.id ?? ''}/download-link`;
    const colleague = await scenario.quality('maestra-colega');
    expect((await scenario.post(link, colleague.session)).status).toBe(200);
    const reader = await scenario.person('maestra-lectora', ['COMERCIAL']);
    expect(errorCode(await scenario.post(link, reader.session))).toBe('FILE_NOT_FOUND');
  });
});

describe('permiso y empresa', () => {
  it('sin permiso se niega y desde otra empresa el documento no existe', async () => {
    const quality = await scenario.quality('maestra-duena');
    const documentId = await currentWordDocument(quality);
    const commercial = await scenario.person('comercial-maestra', ['COMERCIAL']);
    expect(errorCode(await fromDocument(commercial, { document_id: documentId }))).toBe(
      'PERMISSION_DENIED',
    );
    const outsider = await scenario.quality('maestra-otra', scenario.otherTenant.id);
    expect(errorCode(await fromDocument(outsider, { document_id: documentId }))).toBe(
      'DOC_DOCUMENT_NOT_FOUND',
    );
  });
});
