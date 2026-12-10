import { Readable } from 'node:stream';

import { z } from 'zod';

import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { FileStorage } from '../../doc/index.js';
import { citationHtml, decisionHtml, type DisciplinaryHtml } from './disciplinary-documents.js';
import { memoHtml, reviewHtml } from './disciplinary-followup-documents.js';

// La citación, la decisión, la respuesta a la impugnación y el memorando se arman en la API, que puede descifrar el caso, y quedan en el
// almacenamiento privado para que el worker solo los convierta a PDF (B51, decisión 56). El
// worker no recibe la llave de cifrado. La fuente es lo mismo que contendrá el PDF y se borra
// apenas el PDF queda listo.

export type DisciplinaryKind = 'citation' | 'decision' | 'review';

interface Deps {
  readonly cipher: FieldCipher;
  readonly storage: Pick<FileStorage, 'put'>;
}

const htmlSchema = z.object({
  index: z.string(),
  header: z.string(),
  footer: z.string(),
  landscape: z.boolean(),
});

export function sourceKey(tenantId: string, caseId: string, kind: DisciplinaryKind): string {
  return `${tenantId}/hr-disciplinary/${caseId}/${kind}.json`;
}

export function memoSourceKey(tenantId: string, memoId: string): string {
  return `${tenantId}/hr-disciplinary/memos/${memoId}.json`;
}

const BUILDERS = { citation: citationHtml, decision: decisionHtml, review: reviewHtml } as const;

async function put(deps: Deps, key: string, html: DisciplinaryHtml): Promise<void> {
  const body = Buffer.from(JSON.stringify(html), 'utf8');
  await deps.storage.put(
    { key, contentType: 'application/json', sizeBytes: body.length },
    Readable.from(body),
  );
}

/** Arma el documento con el caso tal como quedó y lo deja listo para el worker. */
export async function stageDocument(
  tx: TenantTransaction,
  deps: Deps,
  caseId: string,
  kind: DisciplinaryKind,
): Promise<void> {
  const row = await tx.hrDisciplinaryCase.findFirstOrThrow({ where: { id: caseId } });
  await put(
    deps,
    sourceKey(row.tenantId, row.id, kind),
    await BUILDERS[kind](tx, deps.cipher, row),
  );
}

/** Arma el memorando y lo deja listo para el worker. */
export async function stageMemo(tx: TenantTransaction, deps: Deps, memoId: string): Promise<void> {
  const row = await tx.hrDisciplinaryMemo.findFirstOrThrow({ where: { id: memoId } });
  await put(deps, memoSourceKey(row.tenantId, row.id), await memoHtml(tx, deps.cipher, row));
}

export async function readStaged(
  storage: Pick<FileStorage, 'read'>,
  key: string,
): Promise<DisciplinaryHtml> {
  return htmlSchema.parse(JSON.parse((await storage.read(key)).toString('utf8')));
}
