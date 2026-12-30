'use client';

import {
  downloadLinkResponseSchema,
  FILE_SUPPORT_SOURCES,
  FILE_SUPPORT_STATES,
  fileSupportListResponseSchema,
  type FileEntry,
  type FileSupport,
} from '@arza/contracts';
import { Button } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { useHrAction, useHrQuery } from './hr-queries';

// Historial de versiones del soporte de un ítem (B51, E3): reemplazar, rechazar o retirar no borra
// la versión anterior; Talento Humano la consulta y la abre desde aquí.

function OpenVersion(props: {
  readonly employeeId: string;
  readonly support: FileSupport;
}): JSX.Element {
  const api = useApiClient();
  const open = useHrAction<undefined, { url: string }>(
    (_, csrfToken) =>
      api.post(
        `/v1/hr/employees/${props.employeeId}/file/supports/${props.support.id}/download-link`,
        { body: {}, csrfToken, schema: downloadLinkResponseSchema },
      ),
    ({ url }) => {
      window.open(url, '_self');
    },
  );
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Abrir ${props.support.file_name}`}
        pending={open.pending}
        failed={open.error !== null}
        disabled={open.pending}
        onClick={() => {
          open.execute(undefined);
        }}
      >
        Abrir
      </Button>
      {open.error === null ? null : <FormError error={open.error} />}
      {open.dialog}
    </>
  );
}

function VersionRow(props: {
  readonly employeeId: string;
  readonly support: FileSupport;
}): JSX.Element {
  const { support } = props;
  return (
    <li className="space-y-1 p-3">
      <p>
        <strong>{support.file_name}</strong> · {FILE_SUPPORT_STATES[support.state]}
      </p>
      <p className="text-sm">
        Subido por {support.uploaded_by?.name ?? FILE_SUPPORT_SOURCES[support.source]} el{' '}
        {formatDateTime(support.uploaded_at)} ({FILE_SUPPORT_SOURCES[support.source]})
      </p>
      {support.decided_by === null || support.decided_at === null ? null : (
        <p className="text-sm">
          Decidió {support.decided_by.name} el {formatDateTime(support.decided_at)}
        </p>
      )}
      {support.reason === null ? null : <p className="text-sm">Motivo: {support.reason}</p>}
      <OpenVersion employeeId={props.employeeId} support={support} />
    </li>
  );
}

function VersionList(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
}): JSX.Element {
  const query = useHrQuery(
    `/v1/hr/employees/${props.employeeId}/file/${props.entry.item}/supports`,
    fileSupportListResponseSchema,
  );
  return (
    <QueryState query={query} loadingLabel="Cargando versiones">
      {({ data }) =>
        data.length === 0 ? (
          <p>Este ítem todavía no tiene soportes.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {data.map((support) => (
              <VersionRow key={support.id} employeeId={props.employeeId} support={support} />
            ))}
          </ul>
        )
      }
    </QueryState>
  );
}

export function SupportHistory(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
}): JSX.Element {
  return (
    <NewRecord
      allowed
      variant="outline"
      label="Historial"
      ariaLabel={`Historial de versiones de ${props.entry.label}`}
      title={`Versiones: ${props.entry.label}`}
      description="Cada soporte que se subió, quién decidió y con qué resultado."
    >
      {() => <VersionList employeeId={props.employeeId} entry={props.entry} />}
    </NewRecord>
  );
}
