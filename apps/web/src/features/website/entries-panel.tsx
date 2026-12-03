'use client';

import { ENTRY_STATUSES, NEWS_CATEGORIES, type Entry, type EntryKind } from '@arza/contracts';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@arza/ui';
import { CircleQuestionMark, FolderKanban, Megaphone } from 'lucide-react';
import type { JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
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

function PeopleLine({ entry }: { readonly entry: Entry }): JSX.Element {
  return (
    <p className="text-sm text-muted-foreground">
      Redactó: {entry.drafted_by?.name ?? 'el sistema'}
      {entry.approved_by === null ? null : ` · Aprobó: ${entry.approved_by.name}`}
      {entry.client === null ? null : ` · Cliente: ${entry.client.name}`}
    </p>
  );
}

function EntryCard({ entry }: { readonly entry: Entry }): JSX.Element {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {entry.title}
          <Badge tone={ENTRY_STATUS_TONES[entry.status]}>{ENTRY_STATUSES[entry.status]}</Badge>
          {entry.category === null ? null : <Badge>{NEWS_CATEGORIES[entry.category]}</Badge>}
        </CardTitle>
        <CardDescription className="break-words">
          {ENTRY_PUBLIC_PATHS[entry.kind]}/{entry.slug}
          {publishedText(entry)}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <PeopleLine entry={entry} />
        <EntryActions entry={entry} />
      </CardContent>
    </Card>
  );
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
            <ul className="grid gap-4 lg:grid-cols-2" aria-label={texts.list}>
              {data.map((entry) => (
                <li key={entry.id}>
                  <EntryCard entry={entry} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </div>
  );
}
