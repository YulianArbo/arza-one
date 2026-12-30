'use client';

import {
  PERSONAL_DATA_EXPORT_STATUSES,
  PERSONAL_DATA_OUTCOMES,
  PRIVACY_REQUEST_EVENTS,
  type PrivacyRequest,
} from '@arza/contracts';
import { Badge, Button } from '@arza/ui';
import { FileDown } from 'lucide-react';
import { useState, type JSX } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { HrBlock } from '../hr/hr-block';
import { save } from '../reports/save-file';
import { EXPORT_STATUS_TONES, OUTCOME_TONES } from './request-labels';
import { useExportPdf } from './request-queries';

// Tarjetas de la ficha de una solicitud (B42): las entregas de datos con su PDF, el resultado de la
// supresión por módulo, la respuesta y la historia.

interface Props {
  readonly request: PrivacyRequest;
}

function PdfButton(props: { readonly requestId: string; readonly exportId: string }): JSX.Element {
  const fetchPdf = useExportPdf();
  const [error, setError] = useState<unknown>(null);
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          setError(null);
          fetchPdf(props.requestId, props.exportId).then(save, setError);
        }}
      >
        <FileDown aria-hidden="true" />
        Descargar PDF
      </Button>
      {error === null ? null : <FormError error={error} />}
    </div>
  );
}

type DataExport = PrivacyRequest['exports'][number];

function ExportStatus({ item }: { readonly item: DataExport }): JSX.Element {
  return (
    <Badge tone={EXPORT_STATUS_TONES[item.status]}>
      {PERSONAL_DATA_EXPORT_STATUSES[item.status]}
    </Badge>
  );
}

export function ExportsCard({ request }: Props): JSX.Element | null {
  if (request.exports.length === 0) return null;
  const pdf = (item: DataExport) =>
    item.status === 'ready' ? <PdfButton requestId={request.id} exportId={item.id} /> : null;
  return (
    <HrBlock id="entregas" title="Entregas de los datos">
      <RecordTable
        label="Archivos con los datos del titular"
        headers={['Pedida', 'Estado', 'Lista', '']}
        items={request.exports}
        keyOf={(item) => item.id}
        cellsOf={(item) => [
          formatDateTime(item.requested_at),
          <ExportStatus key="status" item={item} />,
          formatDateTime(item.ready_at),
          pdf(item),
        ]}
        rowOf={(item) => ({
          title: `Pedida el ${formatDateTime(item.requested_at)}`,
          detail: `Lista: ${formatDateTime(item.ready_at)}`,
          status: <ExportStatus item={item} />,
          mark: item.status,
          content: pdf(item),
        })}
      />
    </HrBlock>
  );
}

type ErasedSection = NonNullable<PrivacyRequest['erasure']>['sections'][number];

function Outcome({ section }: { readonly section: ErasedSection }): JSX.Element {
  return (
    <Badge tone={OUTCOME_TONES[section.outcome]}>{PERSONAL_DATA_OUTCOMES[section.outcome]}</Badge>
  );
}

export function ErasureCard({ request }: Props): JSX.Element | null {
  if (request.erasure === null) return null;
  return (
    <HrBlock
      id="supresion"
      title={`Resultado de la supresión (${formatDateTime(request.erasure.erased_at)})`}
    >
      <RecordTable
        label="Qué pasó con los datos en cada módulo"
        headers={['Módulo', 'Resultado', 'Registros', 'Motivo']}
        items={request.erasure.sections}
        keyOf={(section) => section.key}
        cellsOf={(section) => [
          section.title,
          <Outcome key="outcome" section={section} />,
          section.count,
          section.reason ?? '—',
        ]}
        rowOf={(section) => ({
          title: section.title,
          detail: `${String(section.count)} registros`,
          status: <Outcome section={section} />,
          content: section.reason,
        })}
      />
    </HrBlock>
  );
}

export function ResponseCard({ request }: Props): JSX.Element | null {
  if (request.response === null) return null;
  return (
    <HrBlock
      id="respuesta"
      title={`Respuesta enviada el ${formatDateTime(request.responded_at)}`}
      card
    >
      <p className="whitespace-pre-line text-sm">{request.response}</p>
    </HrBlock>
  );
}

export function HistoryCard({ request }: Props): JSX.Element {
  return (
    <HrBlock id="historia" title="Historia" card>
      <ol className="flex flex-col gap-3 text-sm" aria-label="Historia de la solicitud">
        {request.events.map((event) => (
          <li key={`${event.kind}-${event.occurred_at}`} className="border-l-2 pl-3">
            <p className="font-medium">{PRIVACY_REQUEST_EVENTS[event.kind]}</p>
            <p className="text-muted-foreground">
              {formatDateTime(event.occurred_at)} · {event.actor ?? 'El sistema'}
              {event.mailed_at === null ? '' : ' · enviado al titular por correo'}
            </p>
            {event.note === null ? null : <p className="whitespace-pre-line">{event.note}</p>}
          </li>
        ))}
      </ol>
    </HrBlock>
  );
}
