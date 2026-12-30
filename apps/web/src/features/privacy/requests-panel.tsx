'use client';

import {
  PRIVACY_REQUEST_KINDS,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_RIGHTS,
  type PrivacyRequestListResponse,
  type PrivacyRequestSummary,
} from '@arza/contracts';
import { Badge, EmptyState, FactList, Pager, SelectField, useCursorTrail } from '@arza/ui';
import Link from 'next/link';
import { useState, type JSX, type ReactNode } from 'react';

import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { optionsOf } from '../projects/form-bits';
import { ReportExport } from '../reports/report-export';
import { RequestForm } from './request-form';
import { B42_PATHS, REQUEST_STATUS_TONES } from './request-labels';
import { usePrivacyRequests } from './request-queries';

// Privacidad › Solicitudes de titulares (B42, ficha 17.19): la bandeja del Oficial con la fecha
// límite legal de cada una, lo vencido resaltado, el registro de lo que llega por otros canales y
// la descarga del registro en CSV.

const STATUS_OPTIONS = [{ value: '', label: 'Todas' }, ...optionsOf(PRIVACY_REQUEST_STATUSES)];

function DueCell({ request }: { readonly request: PrivacyRequestSummary }): JSX.Element {
  if (request.paused) return <Badge tone="info">Plazo suspendido</Badge>;
  const text = formatDate(request.due_on);
  if (request.overdue) return <Badge tone="destructive">Vencida: {text}</Badge>;
  return (
    <span>
      {text}
      {request.extended ? ' (con prórroga)' : ''}
    </span>
  );
}

const holderOf = (request: PrivacyRequestSummary): string =>
  request.party?.name ?? request.requester_name;

function StatusBadge({ request }: { readonly request: PrivacyRequestSummary }): JSX.Element {
  return (
    <Badge tone={REQUEST_STATUS_TONES[request.status]}>
      {PRIVACY_REQUEST_STATUSES[request.status]}
    </Badge>
  );
}

function requestCells(request: PrivacyRequestSummary): ReactNode[] {
  return [
    <Link
      key="code"
      href={B42_PATHS.request(request.id)}
      className="font-medium text-primary underline-offset-4 hover:underline"
    >
      {request.code}
    </Link>,
    holderOf(request),
    <span key="right">
      {PRIVACY_RIGHTS[request.right]}
      <span className="block text-xs text-muted-foreground">
        {PRIVACY_REQUEST_KINDS[request.kind]}
      </span>
    </span>,
    formatDateTime(request.received_at),
    <DueCell key="due" request={request} />,
    <StatusBadge key="status" request={request} />,
  ];
}

function requestRow(request: PrivacyRequestSummary): HrRow {
  return {
    code: request.code,
    title: holderOf(request),
    detail: `${PRIVACY_RIGHTS[request.right]} · ${PRIVACY_REQUEST_KINDS[request.kind]}`,
    status: (
      <span className="flex flex-col items-start gap-1">
        <StatusBadge request={request} />
        {request.overdue ? <DueCell request={request} /> : null}
      </span>
    ),
    content: (
      <>
        <FactList
          facts={[
            { label: 'Recibida', value: formatDateTime(request.received_at) },
            { label: 'Fecha límite', value: <DueCell request={request} /> },
          ]}
        />
        <RowActions>
          <OpenRecord href={B42_PATHS.request(request.id)} label="Abrir la solicitud" />
        </RowActions>
      </>
    ),
  };
}

const HEADERS = ['Código', 'Titular', 'Qué pide', 'Recibida', 'Fecha límite', 'Estado'];

type PagerControls = ReturnType<typeof useCursorTrail>['pager'];

function RequestPage(props: {
  readonly page: PrivacyRequestListResponse;
  readonly pager: PagerControls;
}) {
  if (props.page.data.length === 0) {
    return (
      <EmptyState
        title="No hay solicitudes"
        description="Llegan por el sitio web, el portal del cliente, una PQRSF o las registra usted."
      />
    );
  }
  return (
    <>
      <RecordTable
        label="Solicitudes de titulares, las más recientes primero"
        headers={HEADERS}
        items={props.page.data}
        keyOf={(request) => request.id}
        cellsOf={requestCells}
        rowOf={requestRow}
      />
      <Pager page={props.page} {...props.pager} />
    </>
  );
}

export function RequestsPanel(): JSX.Element {
  const [status, setStatus] = useState('');
  const trail = useCursorTrail();
  const requests = usePrivacyRequests(status, trail.cursor);
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar
        action={
          <RowActions>
            <RecordDialog
              triggerLabel="Registrar solicitud"
              title="Registrar una solicitud"
              description="Para lo que llega por correo, teléfono, en persona o por escrito."
            >
              {() => <RequestForm />}
            </RecordDialog>
            <ReportExport report="privacy_requests" />
          </RowActions>
        }
      >
        <div className="max-w-xs">
          <SelectField
            id="solicitudes-estado"
            label="Estado"
            required={false}
            options={STATUS_OPTIONS}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              trail.reset();
            }}
          />
        </div>
      </ListToolbar>
      <QueryState query={requests} loadingLabel="Cargando las solicitudes">
        {(page) => <RequestPage page={page} pager={trail.pager} />}
      </QueryState>
    </div>
  );
}
