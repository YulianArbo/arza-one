'use client';

import { ENTRY_STATUSES, NEWS_CATEGORIES, type Entry, type EntryKind } from '@arza/contracts';
import { Badge, EmptyState, FactList, type Fact } from '@arza/ui';
import { CircleQuestionMark, FolderKanban, Megaphone } from 'lucide-react';
import type { JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { EntryActions } from './entry-actions';
import { EntryForm } from './entry-form';
import { useEntries } from './entry-queries';
import { ENTRY_PUBLIC_PATHS, ENTRY_STATUS_TONES } from './labels';

// Sitio web › Proyectos y Sitio web › Noticias (B49, E6): se redactan, otra persona los aprueba y
// se publican ya o en una fecha.

const TEXTS = {
  project: {
    create: 'Nuevo proyecto',
    list: 'Proyectos del sitio',
    loading: 'Cargando los proyectos',
    empty: 'Todavía no hay proyectos',
    icon: <FolderKanban aria-hidden="true" />,
  },
  news: {
    create: 'Nueva noticia',
    list: 'Noticias del sitio',
    loading: 'Cargando las noticias',
    empty: 'Todavía no hay noticias',
    icon: <Megaphone aria-hidden="true" />,
  },
  faq: {
    create: 'Nueva pregunta',
    list: 'Preguntas frecuentes del sitio',
    loading: 'Cargando las preguntas',
    empty: 'Todavía no hay preguntas',
    icon: <CircleQuestionMark aria-hidden="true" />,
  },
} as const;

/** Desde cuándo se ve, o para cuándo quedó programado. */
function publishedText(entry: Entry): string {
  if (entry.published_at === null) return '';
  const future = new Date(entry.published_at) > new Date();
  return ` · ${future ? 'Programado para el' : 'Publicado el'} ${formatDateTime(entry.published_at)}`;
}

function entryFacts(entry: Entry): Fact[] {
  const facts: Fact[] = [{ label: 'Redactó', value: entry.drafted_by?.name ?? 'el sistema' }];
  if (entry.approved_by !== null) facts.push({ label: 'Aprobó', value: entry.approved_by.name });
  if (entry.client !== null) facts.push({ label: 'Cliente', value: entry.client.name });
  return facts;
}

function entryRow(entry: Entry): HrRow {
  return {
    title: entry.title,
    detail: `${ENTRY_PUBLIC_PATHS[entry.kind]}/${entry.slug}${publishedText(entry)}`,
    status: (
      <span className="flex flex-wrap gap-2">
        <Badge tone={ENTRY_STATUS_TONES[entry.status]}>{ENTRY_STATUSES[entry.status]}</Badge>
        {entry.category === null ? null : <Badge>{NEWS_CATEGORIES[entry.category]}</Badge>}
      </span>
    ),
    mark: entry.status,
    content: (
      <>
        <FactList facts={entryFacts(entry)} />
        <EntryActions entry={entry} />
      </>
    ),
  };
}

export function EntriesPanel({ kind }: { readonly kind: EntryKind }): JSX.Element {
  const query = useEntries(kind);
  const permissions = usePermissions();
  const texts = TEXTS[kind];
  return (
    <div className="flex flex-col gap-4">
      {permissions.can('web.entry.manage') ? (
        <div>
          <RecordDialog
            triggerLabel={texts.create}
            title={texts.create}
            description="Se guarda en borrador; otra persona lo aprueba antes de publicarlo."
          >
            {(close) => <EntryForm kind={kind} entry={null} onSaved={close} />}
          </RecordDialog>
        </div>
      ) : null}
      <QueryState query={query} loadingLabel={texts.loading}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState
              icon={texts.icon}
              title={texts.empty}
              description="Lo que se publique aquí se verá en el sitio."
            />
          ) : (
            <HrRows
              label={texts.list}
              items={data}
              empty=""
              keyOf={(entry) => entry.id}
              rowOf={entryRow}
            />
          )
        }
      </QueryState>
    </div>
  );
}
