'use client';

import {
  publicEntryListResponseSchema,
  type EntryKind,
  type PublicEntrySummary,
} from '@arza/contracts';
import { LoadingState } from '@arza/ui';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import Link from 'next/link';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { EntryCard } from './entry-card';
import { SITE_ENTRY_PATHS, sectionHref } from './site-content';
import { GoIcon } from './site-icons';
import { OldAnchors, SectionHead, SiteAction } from './site-sections';

// Proyectos y noticias publicados (B49, E6; «Retícula viva», 12/2026): los más recientes en la
// portada y todos en su página.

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

/** Aviso con borde de línea punteada: sin publicaciones o si no llegaron. */
function NoEntries({ failed }: { readonly failed: boolean }): JSX.Element {
  return (
    <div role={failed ? 'alert' : undefined} className="site-empty">
      <div>
        <h3 className="text-2xl">
          {failed ? 'No pudimos mostrar las publicaciones.' : 'Todavía no hay publicaciones.'}
        </h3>
        <p className="mt-2 max-w-[60ch] text-muted-foreground">
          {failed
            ? 'Intente de nuevo en unos minutos o escríbanos y le contamos.'
            : 'Cuando ARZA TECH publique novedades, guías o proyectos entregados, aparecerán aquí.'}
        </p>
      </div>
      <SiteAction href={sectionHref('cotizar')} kind="main">
        Cotizar con ARZA TECH
      </SiteAction>
    </div>
  );
}

/** Lo más reciente de noticias y proyectos, en orden de fecha. */
function LatestEntries(): JSX.Element {
  const news = usePublicEntries('news', HOME_LIMIT);
  const projects = usePublicEntries('project', HOME_LIMIT);
  if (news.isPending || projects.isPending) return <LoadingState label="Cargando" />;
  const latest = [...(news.data ?? []), ...(projects.data ?? [])]
    .sort((a, b) => b.published_at.localeCompare(a.published_at))
    .slice(0, HOME_LIMIT);
  if (latest.length === 0) return <NoEntries failed={news.isError || projects.isError} />;
  return (
    <div data-enter="rows" data-count={latest.length} className="site-posts">
      {latest.map((entry) => (
        <EntryCard key={entry.id} entry={entry} />
      ))}
    </div>
  );
}

const ALL_LINKS = [
  { href: SITE_ENTRY_PATHS.news, label: 'Ver todas las noticias' },
  { href: SITE_ENTRY_PATHS.project, label: 'Ver todos los proyectos' },
  { href: SITE_ENTRY_PATHS.faq, label: 'Ver preguntas frecuentes' },
] as const;

export function PublicationsSection(): JSX.Element {
  return (
    <section
      aria-labelledby="publicaciones-titulo"
      id="publicaciones"
      className="site-section relative overflow-x-clip border-t"
    >
      <OldAnchors ids={['noticias', 'proyectos']} />
      <div className="site-frame">
        <SectionHead id="publicaciones-titulo" title="Publicaciones">
          Novedades de la plataforma, proyectos entregados y guías.
        </SectionHead>
        <LatestEntries />
        <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-1">
          {ALL_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="inline-flex min-h-11 items-center gap-2 font-medium text-primary"
              >
                <span className="site-link">{link.label}</span>
                <GoIcon />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function EntryGrid({ kind }: { readonly kind: EntryKind }): JSX.Element {
  const { data, isError } = usePublicEntries(kind, PAGE_LIMIT);
  if (data === undefined && !isError) return <LoadingState label="Cargando" />;
  if (data === undefined || data.length === 0) {
    return (
      <p className="site-empty text-muted-foreground" role={isError ? 'alert' : undefined}>
        {isError ? ERROR : EMPTY[kind]}
      </p>
    );
  }
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((entry) => (
        <li key={entry.id}>
          <EntryCard entry={entry} />
        </li>
      ))}
    </ul>
  );
}

/** Todos los publicados de una clase, en su página. */
export function EntriesPage(props: {
  readonly kind: EntryKind;
  readonly title: string;
  readonly description: string;
}): JSX.Element {
  return (
    <section className="site-frame flex flex-col gap-10 py-16">
      <header className="flex flex-col gap-4">
        <h1>{props.title}</h1>
        <p className="site-lead">{props.description}</p>
      </header>
      <EntryGrid kind={props.kind} />
    </section>
  );
}
