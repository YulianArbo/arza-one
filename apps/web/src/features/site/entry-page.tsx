import type { EntryKind } from '@arza/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache, type JSX } from 'react';

import { loadWebEnv } from '../../lib/config/web-env';
import { EntryArticle } from './entry-article';
import { loadPublishedEntry } from './published-entry';
import { SITE_ENTRY_PATHS, entryImagePath } from './site-content';

// Página de un proyecto o una noticia (B49, E6). Se pide una sola vez por visita, para el título del
// navegador y para el contenido.

export interface EntryPageProps {
  readonly params: Promise<{ readonly direccion: string }>;
}

const ALL_LABELS: Readonly<Record<EntryKind, string>> = {
  project: 'Ver todos los proyectos',
  news: 'Ver todas las noticias',
  faq: 'Ver todas las preguntas frecuentes',
};

const load = cache((kind: EntryKind, slug: string) =>
  loadPublishedEntry(loadWebEnv().API_URL, { kind, slug }),
);

export async function entryMetadata(kind: EntryKind, props: EntryPageProps): Promise<Metadata> {
  const entry = await load(kind, (await props.params).direccion);
  return entry === null ? {} : { title: entry.title, description: entry.summary };
}

export async function renderEntryPage(
  kind: EntryKind,
  props: EntryPageProps,
): Promise<JSX.Element> {
  const entry = await load(kind, (await props.params).direccion);
  if (entry === null) notFound();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-16">
      <Link
        href={SITE_ENTRY_PATHS[kind]}
        className="text-sm text-primary underline underline-offset-4"
      >
        {ALL_LABELS[kind]}
      </Link>
      <EntryArticle
        entry={entry}
        imagePath={entry.image_alt === null ? null : entryImagePath(entry.id)}
      />
    </div>
  );
}
