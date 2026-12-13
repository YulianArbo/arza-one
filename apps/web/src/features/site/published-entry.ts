import {
  entrySlugSchema,
  publicEntryListResponseSchema,
  publicEntrySchema,
  type EntryKind,
  type PublicEntry,
  type PublicEntrySummary,
} from '@arza/contracts';
import type { z } from 'zod';

// El servidor del sitio pide a la API los proyectos y las noticias publicados (B49, E6), para que una
// dirección inexistente, retirada o todavía programada responda 404 y para el mapa del sitio. Si la
// API no responde, se trata como si no hubiera contenido.

const TIMEOUT_MS = 3000;

/** Lee una respuesta pública de la API; null si no existe, no responde o no cumple el esquema. */
export async function readPublic<T extends z.ZodType>(
  url: URL,
  schema: T,
  fetcher: typeof fetch,
): Promise<z.infer<T> | null> {
  try {
    const response = await fetcher(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return schema.safeParse(await response.json()).data ?? null;
  } catch {
    return null;
  }
}

export async function loadPublishedEntry(
  apiUrl: string,
  address: { readonly kind: EntryKind; readonly slug: string },
  fetcher: typeof fetch = fetch,
): Promise<PublicEntry | null> {
  if (!entrySlugSchema.safeParse(address.slug).success) return null;
  const url = new URL(`/v1/public/entries/${address.kind}/${address.slug}`, apiUrl);
  return readPublic(url, publicEntrySchema, fetcher);
}

export async function loadPublishedEntries(
  apiUrl: string,
  kind: EntryKind,
  fetcher: typeof fetch = fetch,
): Promise<readonly PublicEntrySummary[]> {
  const url = new URL(`/v1/public/entries?kind=${kind}`, apiUrl);
  return (await readPublic(url, publicEntryListResponseSchema, fetcher))?.data ?? [];
}
