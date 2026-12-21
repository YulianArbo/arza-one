import type { DocDocument, DocVersion } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { documentNotFound } from './doc-messages.js';

// Documentos designados (ajuste del 20/12/2026): otro módulo escoge un documento que todo el
// personal interno debe poder leer, como el Reglamento Interno de Trabajo en «Mi perfil». Solo ese
// documento se lee sin la visibilidad por proceso, y nunca si es restringido (numeral 15.4).

export interface DesignatedReading {
  readonly document: { readonly id: string; readonly code: string; readonly title: string };
  readonly version: {
    readonly id: string;
    readonly label: string;
    readonly publishedAt: Date | null;
    readonly pdfReady: boolean;
  } | null;
  readonly acknowledgedAt: Date | null;
}

/** La versión vigente del documento, o nula si no tiene. */
export async function currentVersionOf(
  tx: TenantTransaction,
  document: DocDocument,
): Promise<DocVersion | null> {
  if (document.status !== 'current' || document.currentVersionId === null) return null;
  return tx.docVersion.findFirst({ where: { id: document.currentVersionId, status: 'current' } });
}

const READABLE = {
  deletedAt: null,
  status: { not: 'disposed' },
  classification: { not: 'restricted' },
} as const;

/** El documento designado, si existe, no se dispuso y no es restringido. */
export async function designatedDocument(tx: TenantTransaction, id: string): Promise<DocDocument> {
  const document = await tx.docDocument.findFirst({ where: { id, ...READABLE } });
  if (document === null) throw documentNotFound();
  return document;
}

/** Busca por código el documento que se quiere designar. */
export async function designatableByCode(
  tx: TenantTransaction,
  code: string,
): Promise<DesignatedReading['document']> {
  const document = await tx.docDocument.findFirst({
    where: { code: { equals: code, mode: 'insensitive' }, ...READABLE },
  });
  if (document === null) throw documentNotFound();
  return { id: document.id, code: document.code, title: document.title };
}

/** Lo que la persona ve del documento designado; nulo si ya no se puede leer. */
export async function designatedReading(
  tx: TenantTransaction,
  documentId: string,
  userId: string,
): Promise<DesignatedReading | null> {
  const document = await tx.docDocument.findFirst({ where: { id: documentId, ...READABLE } });
  if (document === null) return null;
  const version = await currentVersionOf(tx, document);
  const mine =
    version === null
      ? null
      : await tx.docAcknowledgement.findFirst({
          where: { versionId: version.id, userId, deletedAt: null },
        });
  return {
    document: { id: document.id, code: document.code, title: document.title },
    version:
      version === null
        ? null
        : {
            id: version.id,
            label: version.versionLabel,
            publishedAt: version.publishedAt,
            pdfReady: (version.copyFileId ?? version.pdfFileId) !== null,
          },
    acknowledgedAt: mine?.acknowledgedAt ?? null,
  };
}
