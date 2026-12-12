import {
  saveEntrySchema,
  type Entry,
  type EntryKind,
  type NewsCategory,
  type SaveEntry,
} from '@arza/contracts';

import { problemsOf } from '../finance/ledger-ui';

// Valores del formulario de un proyecto o una noticia (B49, E6) y su paso al contrato de la API.

export interface EntryValues {
  readonly title: string;
  readonly slug: string;
  readonly summary: string;
  readonly body: string;
  readonly category: NewsCategory;
  readonly sort_order: string;
  readonly image_file_id: string | null;
  readonly image_alt: string;
  readonly client_party_id: string;
  readonly client_authorized_on: string;
  readonly client_authorization_file_id: string | null;
}

export function entryValues(entry: Entry | null): EntryValues {
  return {
    title: entry?.title ?? '',
    slug: entry?.slug ?? '',
    summary: entry?.summary ?? '',
    body: entry?.body ?? '',
    category: entry?.category ?? 'update',
    sort_order: String(entry?.sort_order ?? 100),
    image_file_id: entry?.image_file_id ?? null,
    image_alt: entry?.image_alt ?? '',
    client_party_id: entry?.client?.id ?? '',
    client_authorized_on: entry?.client_authorized_on ?? '',
    client_authorization_file_id: entry?.client_authorization_file_id ?? null,
  };
}

/** Dirección a partir del título: «Nueva sede en Cali» → «nueva-sede-en-cali». */
export function slugOf(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/gu, '');
}

function orNull(value: string): string | null {
  return value.trim() === '' ? null : value.trim();
}

interface EntryRequest {
  readonly body: SaveEntry | null;
  readonly problems: Record<string, string>;
}

/** El cuerpo para la API, o los problemas por campo; se valida con el mismo esquema. */
export function entryRequest(kind: EntryKind, values: EntryValues): EntryRequest {
  const client = kind === 'project' ? orNull(values.client_party_id) : null;
  const parsed = saveEntrySchema.safeParse({
    kind,
    title: values.title,
    slug: orNull(values.slug) ?? slugOf(values.title),
    summary: values.summary,
    body: values.body,
    category: kind === 'news' ? values.category : null,
    sort_order: values.sort_order.trim() === '' ? 100 : Number(values.sort_order),
    image_file_id: values.image_file_id,
    image_alt: values.image_file_id === null ? null : orNull(values.image_alt),
    client_party_id: client,
    client_authorized_on: client === null ? null : orNull(values.client_authorized_on),
    client_authorization_file_id: client === null ? null : values.client_authorization_file_id,
  });
  return parsed.success
    ? { body: parsed.data, problems: {} }
    : { body: null, problems: problemsOf(parsed.error) };
}
