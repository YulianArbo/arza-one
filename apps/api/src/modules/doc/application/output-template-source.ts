import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';

import type { CreateOutputTemplateFromDocument } from '@arza/contracts';
import { docxTemplateVariables, TemplateSyntaxError } from '@arza/templates';
import { v7 as uuidv7 } from 'uuid';

import type { DocDocument, DocVersion, File } from '../../../generated/prisma/client.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { FileStorage } from '../infrastructure/file-storage.js';
import { documentNotFound, integrityFailed } from './doc-messages.js';
import { auditDoc, readerOf, type DocActor } from './doc-support.js';
import { visibleDocument } from './documents.js';
import { outputTemplateInvalid, outputTemplateNotEditable } from './form-messages.js';

// Plantilla maestra desde el Word oficial (B49, decisiones 10 y 11): la plantilla de salida nace
// en borrador con una COPIA del Word de la versión vigente del documento. Calidad le pone las
// marcas {campo} y la publica; el PDF de cada registro sale así con el encabezado, el logo, las
// tablas y el pie del original. El documento oficial y su versión no cambian.

export const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

interface OfficialSource {
  readonly document: DocDocument;
  readonly version: DocVersion;
  readonly file: File;
}

/** La versión vigente en Word de un documento que la persona puede ver. */
async function officialSource(
  tx: TenantTransaction,
  principal: Principal,
  ability: AppAbility,
  documentId: string,
): Promise<OfficialSource> {
  const document = await visibleDocument(tx, await readerOf(tx, principal, ability), documentId);
  if (document === null) throw documentNotFound();
  const version =
    document.status === 'current' && document.currentVersionId !== null
      ? await tx.docVersion.findFirst({
          where: { id: document.currentVersionId, status: 'current', deletedAt: null },
          include: { sourceFile: true },
        })
      : null;
  if (version === null) throw outputTemplateInvalid('El documento no tiene una versión vigente.');
  if (version.sourceFile.mimeType !== WORD) {
    throw outputTemplateInvalid('La versión vigente no está en Word (.docx).');
  }
  return { document, version, file: version.sourceFile };
}

/** El siguiente número de versión de la plantilla con ese código, si se puede crear. */
async function nextOutputVersion(tx: TenantTransaction, code: string): Promise<number> {
  const previous = await tx.docOutputTemplate.findFirst({
    where: { code, deletedAt: null },
    orderBy: { outputVersion: 'desc' },
  });
  if (previous !== null && previous.engine !== 'docx') {
    throw outputTemplateInvalid('Esa plantilla ya existe con otro tipo (HTML o Word).');
  }
  if (previous?.status === 'draft') {
    throw outputTemplateNotEditable('Esa plantilla ya tiene un borrador. Edítelo o publíquelo.');
  }
  return (previous?.outputVersion ?? 0) + 1;
}

function variablesOf(content: Buffer): string[] {
  try {
    return docxTemplateVariables(content);
  } catch (error) {
    if (error instanceof TemplateSyntaxError) throw outputTemplateInvalid(error.message);
    throw error;
  }
}

export interface FromDocumentRequest {
  readonly principal: Principal;
  readonly ability: AppAbility;
  readonly input: CreateOutputTemplateFromDocument;
  readonly actor: DocActor;
}

interface WordCopy {
  readonly fileId: string;
  readonly key: string;
  readonly variables: string[];
}

/** Copia el Word oficial a un archivo nuevo de la plantilla, después de revisar su huella. */
async function copyWord(
  tx: TenantTransaction,
  storage: Pick<FileStorage, 'read' | 'put' | 'delete'>,
  source: OfficialSource,
  target: { readonly actor: DocActor; readonly code: string },
): Promise<WordCopy> {
  const content = await storage.read(source.file.storageKey);
  const sha256 = createHash('sha256').update(content).digest('hex');
  if (sha256 !== source.file.sha256) throw integrityFailed();
  const variables = variablesOf(content);
  const fileId = uuidv7();
  const key = `${target.actor.tenantId}/${fileId}`;
  await storage.put({ key, contentType: WORD, sizeBytes: content.length }, Readable.from(content));
  const fileRow = {
    data: {
      id: fileId,
      tenantId: target.actor.tenantId,
      storageKey: key,
      fileName: `${target.code} plantilla.docx`,
      mimeType: WORD,
      sizeBytes: content.length,
      sha256,
      scanStatus: 'available',
      scannedAt: target.actor.at,
    },
  };
  await tx.file.create(fileRow).catch(async (error: unknown) => {
    await storage.delete(key);
    throw error;
  });
  return { fileId, key, variables };
}

/** El borrador de la plantilla, ligado a la versión de origen, y su evento de auditoría. */
async function recordTemplate(
  tx: TenantTransaction,
  source: OfficialSource,
  draft: { readonly actor: DocActor; readonly code: string; readonly name: string },
  copy: WordCopy,
): Promise<string> {
  const outputVersion = await nextOutputVersion(tx, draft.code);
  const created = await tx.docOutputTemplate.create({
    data: {
      tenantId: draft.actor.tenantId,
      code: draft.code,
      name: draft.name,
      engine: 'docx',
      outputVersion,
      fileId: copy.fileId,
      sourceVersionId: source.version.id,
      variables: copy.variables,
    },
  });
  await auditDoc(tx, draft.actor, {
    action: 'doc.output_template.create_from_document',
    entityType: 'doc_output_template',
    entityId: created.id,
    changes: {
      code: draft.code,
      output_version: outputVersion,
      document_code: source.document.code,
      version_label: source.version.versionLabel,
      file_id: copy.fileId,
    },
  });
  return created.id;
}

/**
 * Crea el borrador con la copia. Si algo falla después de guardar la copia, se borra; el archivo
 * del documento oficial nunca se toca.
 */
export async function createFromDocument(
  tx: TenantTransaction,
  storage: Pick<FileStorage, 'read' | 'put' | 'delete'>,
  request: FromDocumentRequest,
): Promise<string> {
  const { principal, ability, input, actor } = request;
  const source = await officialSource(tx, principal, ability, input.document_id);
  const code = input.code ?? source.document.code;
  await nextOutputVersion(tx, code);
  const copy = await copyWord(tx, storage, source, { actor, code });
  try {
    const name = input.name ?? source.document.title;
    return await recordTemplate(tx, source, { actor, code, name }, copy);
  } catch (error) {
    await storage.delete(copy.key);
    throw error;
  }
}
