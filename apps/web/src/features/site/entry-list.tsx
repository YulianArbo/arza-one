'use client';

import {
  NEWS_CATEGORIES,
  publicEntryListResponseSchema,
  type EntryKind,
  type PublicEntrySummary,
} from '@arza/contracts';
import { LoadingState } from '@arza/ui';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDayOf } from '../../lib/format/date-time';
import { EntryImage } from './entry-article';
import { SITE_ENTRY_PATHS, entryImagePath } from './site-content';

// Proyectos y noticias publicados (B49, E6): los primeros en la portada y todos en su página.

const HOME_LIMIT = 3;
const PAGE_LIMIT = 60;

const EMPTY: Readonly<Record<EntryKind, string>> = {
  project: 'Todavía no hay proyectos publicados. Pronto mostraremos los que nos autoricen.',
  news: 'Todavía no hay noticias publicadas. Vuelva pronto.',
  faq: 'Todavía no hay preguntas publicadas. Escríbanos y le respondemos.',
};
const ERROR = 'No pudimos mostrar este contenido. Intente de nuevo en unos minutos.';

function usePublicEntries(
  kind: EntryKind,
  limit: number,
): UseQueryResult<readonly PublicEntrySummary[]> {
  const api = useApiClient();
  return useQuery({
    queryKey: ['site', 'entries', kind, limit],
    retry: false,
    queryFn: ({ signal }) =>
      api.get(`/v1/public/entries?kind=${kind}&limit=${String(limit)}`, {
        schema: publicEntryListResponseSchema,
        signal,
      }),
    select: (response) => response.data,
  });
}

function EntryCard({ entry }: { readonly entry: PublicEntrySummary }): JSX.Element {
  return (
    <div className="site-lift relative flex h-full flex-col gap-3 rounded-2xl border bg-card p-5 focus-within:border-primary">
      {entry.image_alt === null ? null : (
        <EntryImage path={entryImagePath(entry.id)} alt={entry.image_alt} />
      )}
      <p className="text-xs text-muted-foreground">
        {entry.category === null ? null : `${NEWS_CATEGORIES[entry.category]} · `}
        {formatDayOf(entry.published_at)}
      </p>
      <h3 className="font-medium">
        <Link
          href={`${SITE_ENTRY_PATHS[entry.kind]}/${entry.slug}`}
          className="after:absolute after:inset-0"
        >
          {entry.title}
        </Link>
      </h3>
      <p className="text-sm text-muted-foreground">{entry.summary}</p>
    </div>
  );
}

function EntryList(props: {
  readonly kind: EntryKind;
  readonly query: UseQueryResult<readonly PublicEntrySummary[]>;
}): JSX.Element {
  return <EntryGrid {...props} columns="flex flex-col gap-4" />;
}

function EntryGrid(props: {
  readonly kind: EntryKind;
  readonly query: UseQueryResult<readonly PublicEntrySummary[]>;
  readonly columns?: string;
}): JSX.Element {
  const { data, isError } = props.query;
  if (data === undefined && !isError) return <LoadingState label="Cargando" />;
  if (data === undefined || data.length === 0) {
    return (
      <p className="rounded-2xl border bg-card p-6 text-muted-foreground">
        {isError ? ERROR : EMPTY[props.kind]}
      </p>
    );
  }
  return (
    <ul className={props.columns ?? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
      {data.map((entry) => (
        <li key={entry.id}>
          <EntryCard entry={entry} />
        </li>
      ))}
    </ul>
  );
}

/** Los primeros de cada clase, en la portada del sitio, dentro de «Recursos». */
export function EntriesSection(props: {
  readonly kind: EntryKind;
  readonly id: string;
  readonly title: string;
  readonly allLabel: string;
}): JSX.Element {
  const query = usePublicEntries(props.kind, HOME_LIMIT);
  return (
    <section aria-labelledby={`${props.id}-titulo`} id={props.id} className="flex flex-col gap-6">
      <h2 id={`${props.id}-titulo`} className="text-section">
        {props.title}
      </h2>
      <EntryList kind={props.kind} query={query} />
      {(query.data?.length ?? 0) === 0 ? null : (
        <Link
          href={SITE_ENTRY_PATHS[props.kind]}
          className="site-link inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-primary"
        >
          {props.allLabel}
          <ArrowRight aria-hidden="true" className="site-arrow size-4" />
        </Link>
      )}
    </section>
  );
}

/** Todos los publicados de una clase, en su página. */
export function EntriesPage(props: {
  readonly kind: EntryKind;
  readonly title: string;
  readonly description: string;
}): JSX.Element {
  const query = usePublicEntries(props.kind, PAGE_LIMIT);
  return (
    <section className="site-frame flex flex-col gap-8 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{props.title}</h1>
        <p className="text-muted-foreground">{props.description}</p>
      </header>
      <EntryGrid kind={props.kind} query={query} />
    </section>
  );
}
