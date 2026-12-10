import { Readable } from 'node:stream';

import { z } from 'zod';

import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { FileStorage } from '../../doc/index.js';
import { citationHtml, decisionHtml, type DisciplinaryHtml } from './disciplinary-documents.js';

// La citación y la decisión se arman en la API, que puede descifrar el caso, y quedan en el
// almacenamiento privado para que el worker solo las convierta a PDF (B51, E6.1, decisión 56). El
// worker no recibe la llave de cifrado. La fuente es lo mismo que contendrá el PDF y se borra
// apenas el PDF queda listo.

export type DisciplinaryKind = 'citation' | 'decision';

const htmlSchema = z.object({
  index: z.string(),
  header: z.string(),
  footer: z.string(),
  landscape: z.boolean(),
});

export function sourceKey(tenantId: string, caseId: string, kind: DisciplinaryKind): string {
  return `${tenantId}/hr-disciplinary/${caseId}/${kind}.json`;
}

/** Arma el documento con el caso tal como quedó y lo deja listo para el worker. */
export async function stageDocument(
  tx: TenantTransaction,
  deps: { readonly cipher: FieldCipher; readonly storage: Pick<FileStorage, 'put'> },
  caseId: string,
  kind: DisciplinaryKind,
): Promise<void> {
  const row = await tx.hrDisciplinaryCase.findFirstOrThrow({ where: { id: caseId } });
  const html =
    kind === 'citation'
      ? await citationHtml(tx, deps.cipher, row)
      : await decisionHtml(tx, deps.cipher, row);
  const body = Buffer.from(JSON.stringify(html), 'utf8');
  await deps.storage.put(
    {
      key: sourceKey(row.tenantId, row.id, kind),
      contentType: 'application/json',
      sizeBytes: body.length,
    },
    Readable.from(body),
  );
}

export async function readStaged(
  storage: Pick<FileStorage, 'read'>,
  key: string,
): Promise<DisciplinaryHtml> {
  return htmlSchema.parse(JSON.parse((await storage.read(key)).toString('utf8')));
}
