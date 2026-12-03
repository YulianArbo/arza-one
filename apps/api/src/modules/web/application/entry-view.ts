import type {
  Entry,
  NewsCategory,
  PublicEntry,
  PublicEntryQuery,
  PublicEntrySummary,
  SiteRef,
} from '@arza/contracts';

import type { Prisma, WebEntry } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { toCalendarDate } from '../../core/index.js';
import type { ClientCompanies } from '../../iam/index.js';
import { optionalRef } from './web-support.js';

// Cómo se muestran los proyectos y las noticias (B49, E6): completos para el equipo y solo lo
// publicado, sin el cliente ni quién los redactó, para los visitantes.

/** Nombre de cada cliente, una sola consulta por empresa. */
export async function clientNames(
  tx: TenantTransaction,
  clients: ClientCompanies,
  rows: readonly Pick<WebEntry, 'clientPartyId'>[],
): Promise<Map<string, SiteRef>> {
  const ids = new Set(
    rows.flatMap((row) => (row.clientPartyId === null ? [] : [row.clientPartyId])),
  );
  const names = new Map<string, SiteRef>();
  for (const id of ids) {
    const company = await clients.describe(tx, id);
    names.set(id, { id, name: company?.name ?? 'Cliente' });
  }
  return names;
}

export function entryView(
  row: WebEntry,
  people: ReadonlyMap<string, SiteRef>,
  clients: ReadonlyMap<string, SiteRef>,
): Entry {
  return {
    id: row.id,
    kind: row.kind as Entry['kind'],
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    category: row.category as NewsCategory | null,
    sort_order: row.sortOrder,
    image_file_id: row.imageFileId,
    image_alt: row.imageAlt,
    client: row.clientPartyId === null ? null : (clients.get(row.clientPartyId) ?? null),
    client_authorized_on:
      row.clientAuthorizedOn === null ? null : toCalendarDate(row.clientAuthorizedOn),
    client_authorization_file_id: row.clientAuthorizationFileId,
    status: row.status as Entry['status'],
    drafted_by: optionalRef(people, row.draftedBy),
    approved_by: optionalRef(people, row.approvedBy),
    published_at: row.publishedAt?.toISOString() ?? null,
    version: row.version,
  };
}

/** Publicado y con su fecha cumplida: lo único que ve un visitante. */
function visibleWhere(now: Date) {
  return { status: 'published', deletedAt: null, publishedAt: { lte: now } };
}

function summaryView(row: WebEntry): PublicEntrySummary {
  return {
    id: row.id,
    kind: row.kind as Entry['kind'],
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    category: row.category as NewsCategory | null,
    image_alt: row.imageAlt,
    published_at: (row.publishedAt ?? row.updatedAt).toISOString(),
  };
}

export async function visibleEntries(
  tx: TenantTransaction,
  now: Date,
  query: PublicEntryQuery,
): Promise<PublicEntrySummary[]> {
  const rows = await tx.webEntry.findMany({
    where: { kind: query.kind, ...visibleWhere(now) },
    orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
    take: query.limit,
  });
  return rows.map(summaryView);
}

export async function visibleEntry(
  tx: TenantTransaction,
  now: Date,
  where: Pick<Prisma.WebEntryWhereInput, 'kind' | 'slug'>,
): Promise<PublicEntry | null> {
  const row = await tx.webEntry.findFirst({ where: { ...where, ...visibleWhere(now) } });
  return row === null ? null : { ...summaryView(row), body: row.body };
}

/** El archivo de la imagen de un contenido visible, o null. */
export async function visibleImageFile(
  tx: TenantTransaction,
  now: Date,
  id: string,
): Promise<string | null> {
  const row = await tx.webEntry.findFirst({ where: { id, ...visibleWhere(now) } });
  return row?.imageFileId ?? null;
}
