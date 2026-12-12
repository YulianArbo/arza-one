import type { SiteContentKind } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { anyOfTerms } from '../../doc/index.js';

// Lo publicado en el sitio que responde una pregunta (B49, E7), con la búsqueda en español de B21.
// Solo lo que un visitante ya puede abrir: nunca borradores, programados, retirados ni documentos.

export interface SiteContent {
  readonly kind: SiteContentKind;
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly body: string;
}

const MAX_RESULTS = 3;
const MIN_WORD = 3;

export async function siteContentFor(
  tx: TenantTransaction,
  now: Date,
  question: string,
): Promise<SiteContent[]> {
  const words = question.split(/\s+/u).filter((word) => word.length >= MIN_WORD);
  const query = anyOfTerms(words);
  if (query === null) return [];
  return tx.$queryRaw<SiteContent[]>`
    WITH q AS (SELECT to_tsquery('doc_spanish', ${query}) AS query),
    site AS (
        SELECT kind, id, slug, title, summary, body FROM web_entries
        WHERE status = 'published' AND deleted_at IS NULL AND published_at <= ${now}
        UNION ALL
        SELECT 'page', id, slug, title, coalesce(summary, ''), body FROM web_pages
        WHERE status = 'published' AND deleted_at IS NULL
    ),
    indexed AS (
        SELECT site.*, setweight(to_tsvector('doc_spanish', title), 'A')
            || setweight(to_tsvector('doc_spanish', summary), 'B')
            || setweight(to_tsvector('doc_spanish', body), 'D') AS words
        FROM site
    )
    SELECT kind, id, slug, title, summary, body FROM indexed, q
    WHERE words @@ q.query
    ORDER BY ts_rank(words, q.query) DESC, id
    LIMIT ${MAX_RESULTS}`;
}
