'use client';

import {
  NEWS_CATEGORIES,
  publicEntryListResponseSchema,
  type EntryKind,
  type PublicEntrySummary,
} from '@arza/contracts';
import { LoadingState, cn } from '@arza/ui';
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

function EntryMeta({ entry }: { readonly entry: PublicEntrySummary }): JSX.Element {
  return (
    <p className="text-sm text-muted-foreground">
      {entry.category === null ? null : `${NEWS_CATEGORIES[entry.category]} · `}
      {formatDayOf(entry.published_at)}
    </p>
  );
}

function EntryLink({ entry }: { readonly entry: PublicEntrySummary }): JSX.Element {
  return (
    <Link
      href={`${SITE_ENTRY_PATHS[entry.kind]}/${entry.slug}`}
      className="after:absolute after:inset-0"
    >
      {entry.title}
    </Link>
  );
}

const CARD =
  'site-lift site-zoom relative h-full overflow-hidden rounded-2xl border bg-card focus-within:border-primary';

function CardImage(props: {
  readonly entry: PublicEntrySummary;
  readonly className?: string;
}): JSX.Element | null {
  const { entry, className } = props;
  if (entry.image_alt === null) return null;
  return (
    <div className={cn('aspect-video overflow-hidden', className)}>
      <EntryImage
        path={entryImagePath(entry.id)}
        alt={entry.image_alt}
        className="aspect-auto h-full rounded-none"
      />
    </div>
  );
}

function EntryCard({ entry }: { readonly entry: PublicEntrySummary }): JSX.Element {
  return (
    <div className={cn(CARD, 'flex flex-col')}>
      <CardImage entry={entry} />
      <div className="flex flex-col gap-2 p-6">
        <EntryMeta entry={entry} />
        <h3 className="text-lg font-semibold text-balance">
          <EntryLink entry={entry} />
        </h3>
        <p className="text-sm text-muted-foreground">{entry.summary}</p>
      </div>
    </div>
  );
}

/** La más reciente, en grande: con otras al lado llena su altura; sola, va foto y texto en paralelo. */
function LeadCard(props: {
  readonly entry: PublicEntrySummary;
  readonly alone: boolean;
}): JSX.Element {
  const { entry, alone } = props;
  const layout =
    alone && entry.image_alt !== null ? 'grid lg:grid-cols-[1.25fr_1fr]' : 'flex flex-col';
  return (
    <div className={cn(CARD, layout)}>
      <CardImage
        entry={entry}
        className={alone ? 'lg:h-full' : 'lg:aspect-auto lg:min-h-0 lg:grow'}
      />
      <div className="flex flex-col justify-center gap-3 p-6 sm:p-8 lg:p-10">
        <EntryMeta entry={entry} />
        <h3 className="text-section text-balance">
          <EntryLink entry={entry} />
        </h3>
        <p className="max-w-2xl text-lg text-muted-foreground">{entry.summary}</p>
      </div>
    </div>
  );
}

/** Portada: la primera en grande y las demás al lado. */
function EntryFeature(props: {
  readonly kind: EntryKind;
  readonly query: UseQueryResult<readonly PublicEntrySummary[]>;
}): JSX.Element {
  const [lead, ...rest] = props.query.data ?? [];
  if (lead === undefined) return <EntryGrid {...props} />;
  return (
    <ul className={cn('grid gap-5', rest.length > 0 && 'lg:grid-cols-[1.7fr_1fr]')}>
      <li className={cn(rest.length > 1 && 'lg:row-span-2')}>
        <LeadCard entry={lead} alone={rest.length === 0} />
      </li>
      {rest.map((entry) => (
        <li key={entry.id}>
          <EntryCard entry={entry} />
        </li>
      ))}
    </ul>
  );
}

function EntryGrid(props: {
  readonly kind: EntryKind;
  readonly query: UseQueryResult<readonly PublicEntrySummary[]>;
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
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
    <section
      aria-labelledby={`${props.id}-titulo`}
      id={props.id}
      className="flex flex-col gap-6 not-first:border-t not-first:pt-12"
    >
      <h2 id={`${props.id}-titulo`} className="text-section">
        {props.title}
      </h2>
      <EntryFeature kind={props.kind} query={query} />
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
