'use client';

import {
  CHANGE_REQUEST_ACTIONS,
  CHANGE_REQUEST_STATUSES,
  type ChangeRequest,
} from '@arza/contracts';
import { Badge, buttonVariants, EmptyState, FactList, SelectField } from '@arza/ui';
import { FilePen } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { formatDateTime } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { NEW_REQUEST_PATH, REQUEST_STATUS_TONES, requestPath } from './labels';
import { useChangeRequests } from './sgc-queries';

// Solicitudes de Acción Documental (B19, FT-SGC-001): lista con su estado y el paso de su trámite.
// Quien solo ve lo propio ve las que pidió.

const STATUS_OPTIONS = [
  { value: '', label: 'Todas' },
  ...Object.entries(CHANGE_REQUEST_STATUSES).map(([value, label]) => ({ value, label })),
];

function requestRow(request: ChangeRequest): HrRow {
  const action = CHANGE_REQUEST_ACTIONS[request.action];
  const { document } = request;
  return {
    code: request.code,
    title: document?.title ?? request.title,
    detail: document === null ? action : `${action} · ${document.code}`,
    status: (
      <Badge tone={REQUEST_STATUS_TONES[request.status]}>
        {CHANGE_REQUEST_STATUSES[request.status]}
      </Badge>
    ),
    mark: request.status,
    content: (
      <>
        <FactList
          facts={[
            {
              label: 'Pidió',
              value: `${request.requested_by?.name ?? '—'} · ${formatDateTime(request.requested_at)}`,
            },
          ]}
        />
        <RowActions>
          <OpenRecord href={requestPath(request.id)} label="Abrir la solicitud" />
        </RowActions>
      </>
    ),
  };
}

function Requests({ requests }: { readonly requests: readonly ChangeRequest[] }): JSX.Element {
  if (requests.length === 0) {
    return (
      <EmptyState
        icon={<FilePen />}
        title="No hay solicitudes"
        description="Radique una solicitud para crear, modificar o eliminar un documento del SGC."
      />
    );
  }
  return (
    <HrRows
      label="Solicitudes"
      items={requests}
      empty=""
      keyOf={(request) => request.id}
      rowOf={requestRow}
    />
  );
}

function NewRequestLink(): JSX.Element | null {
  if (!usePermissions().can('doc.change_request.create')) return null;
  return (
    <Link href={NEW_REQUEST_PATH} className={buttonVariants()}>
      <ActionIcon label="Nueva solicitud" />
      Nueva solicitud
    </Link>
  );
}

export function ChangeRequestList(): JSX.Element {
  const [status, setStatus] = useState('');
  const requests = useChangeRequests({ status });
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Solicitudes de Acción Documental"
        description="Para crear, modificar o eliminar un documento del SGC (FT-SGC-001). Calidad las analiza y decide; quien la pide no la decide."
      />
      <ListToolbar action={<NewRequestLink />}>
        <SelectField
          id="solicitudes-estado"
          label="Estado"
          required={false}
          value={status}
          options={STATUS_OPTIONS}
          onChange={(event) => {
            setStatus(event.target.value);
          }}
        />
      </ListToolbar>
      <QueryState query={requests} loadingLabel="Cargando las solicitudes">
        {(data) => <Requests requests={data.data} />}
      </QueryState>
    </div>
  );
}
