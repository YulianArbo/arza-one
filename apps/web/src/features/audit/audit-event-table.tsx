import type { AuditEvent } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { ScrollText } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import type { HrRow } from '../hr/hr-block';
import { RESULT_LABELS, actionLabel, actorLabel, changesSummary, entityLabel } from './labels';

const HEADERS = ['Fecha y hora', 'Quién', 'Qué hizo', 'Registro', 'Resultado', 'Detalle'];

function ResultBadge({ event }: { readonly event: AuditEvent }): JSX.Element {
  return (
    <Badge tone={event.result === 'success' ? 'success' : 'destructive'}>
      {RESULT_LABELS[event.result]}
    </Badge>
  );
}

function eventCells(event: AuditEvent): ReactNode[] {
  return [
    <span key="when" className="whitespace-nowrap">
      {formatDateTime(event.occurred_at)}
    </span>,
    <span key="who">
      {actorLabel(event.actor)}
      {event.ip === null ? null : (
        <span className="block text-xs text-muted-foreground">Desde {event.ip}</span>
      )}
    </span>,
    <span key="what">
      {actionLabel(event.action)}
      <span className="block font-mono text-xs text-muted-foreground">{event.action}</span>
    </span>,
    entityLabel(event.entity_type),
    <ResultBadge key="result" event={event} />,
    <span key="detail" className="block max-w-md text-sm break-words">
      {changesSummary(event.changes)}
    </span>,
  ];
}

function eventRow(event: AuditEvent): HrRow {
  return {
    title: actionLabel(event.action),
    detail: `${formatDateTime(event.occurred_at)} · ${actorLabel(event.actor)}`,
    status: <ResultBadge event={event} />,
    content: (
      <FactList
        facts={[
          { label: 'Registro', value: entityLabel(event.entity_type) },
          { label: 'Acción', value: event.action },
          { label: 'Desde', value: event.ip ?? '—' },
          { label: 'Detalle', value: changesSummary(event.changes) || '—' },
        ]}
      />
    ),
  };
}

interface AuditEventTableProps {
  readonly events: readonly AuditEvent[];
  readonly caption: string;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
}

/** Eventos de auditoría, del más reciente al más antiguo (consulta e historial de un registro). */
export function AuditEventTable({
  events,
  caption,
  emptyTitle,
  emptyDescription,
}: AuditEventTableProps): JSX.Element {
  if (events.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} icon={<ScrollText />} />;
  }
  return (
    <RecordTable
      label={caption}
      headers={HEADERS}
      items={events}
      keyOf={(event) => event.id}
      cellsOf={eventCells}
      rowOf={eventRow}
    />
  );
}
