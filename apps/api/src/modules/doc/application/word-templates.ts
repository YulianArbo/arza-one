import { fillDocxTemplate } from '@arza/templates';

import type { DocOutputTemplate } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { FileStorage } from '../infrastructure/file-storage.js';
import type { SourceDocument } from '../infrastructure/gotenberg-converter.js';
import { WORD } from './output-template-source.js';

// El Word oficial que otro módulo llena con sus datos (B52, etapa 4): Contratos lo usa para los
// formatos comerciales y de terceros. Es la plantilla que Calidad publicó desde el documento
// aprobado; ningún otro módulo lee las tablas doc_.

function publishedWord(tx: TenantTransaction, code: string): Promise<DocOutputTemplate | null> {
  return tx.docOutputTemplate.findFirst({
    where: {
      code,
      status: 'published',
      engine: 'docx',
      fileId: { not: null },
      sourceVersionId: { not: null },
      deletedAt: null,
    },
  });
}

/** ¿Calidad ya publicó el Word oficial de este formato? */
export async function isOfficialWordPublished(
  tx: TenantTransaction,
  code: string,
): Promise<boolean> {
  return (await publishedWord(tx, code)) !== null;
}

/** El Word oficial lleno, listo para convertir a PDF; null si no está publicado. */
export async function officialWordDocument(
  tx: TenantTransaction,
  storage: Pick<FileStorage, 'read'>,
  target: { readonly code: string; readonly fileName: string },
  context: Readonly<Record<string, unknown>>,
): Promise<SourceDocument | null> {
  const fileId = (await publishedWord(tx, target.code))?.fileId ?? null;
  if (fileId === null) return null;
  const file = await tx.file.findFirstOrThrow({ where: { id: fileId } });
  const content = fillDocxTemplate(await storage.read(file.storageKey), context);
  return { fileName: `${target.fileName}.docx`, mimeType: WORD, content };
}
