'use client';

import {
  downloadLinkResponseSchema,
  FILE_ITEM_STATUS,
  myFileResponseSchema,
  type MyFileEntry,
} from '@arza/contracts';
import { Badge, Button, HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { FileSupportForm } from '../hr/file-support-form';
import { FILE_ITEM_TONE, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { useHrAction, useHrQuery } from '../hr/hr-queries';

// Mi historia laboral (B51, E3): la persona ve sus ítems de RE-GTH-002 y su estado, el motivo de
// un rechazo, sube sus soportes (quedan por revisar) y abre solo los que ella misma subió.

const PATH = '/v1/hr/me/file';

function OpenOwnSupport({ entry }: { readonly entry: MyFileEntry }): JSX.Element {
  const api = useApiClient();
  const open = useHrAction<undefined, { url: string }>(
    (_, csrfToken) =>
      api.post(`${PATH}/${entry.item}/download-link`, {
        body: {},
        csrfToken,
        schema: downloadLinkResponseSchema,
      }),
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
        aria-label={`Abrir mi soporte de ${entry.label}`}
        disabled={open.pending}
        onClick={() => {
          open.execute(undefined);
        }}
      >
        Abrir mi soporte
      </Button>
      {open.error === null ? null : <FormError error={open.error} />}
      {open.dialog}
    </>
  );
}

function SubmitOwnSupport({ entry }: { readonly entry: MyFileEntry }): JSX.Element {
  const api = useApiClient();
  const label = entry.status === 'in_review' ? 'Cambiar soporte' : 'Subir soporte';
  return (
    <NewRecord
      allowed={entry.can_submit}
      variant="outline"
      label={label}
      ariaLabel={`${label} de ${entry.label}`}
      title={entry.label}
      description="Talento Humano lo revisará. Si lo rechaza, verá aquí el motivo."
    >
      {(close) => (
        <FileSupportForm
          id={`mi-soporte-${entry.item}`}
          label="Soporte (PDF o imagen)"
          withNote={false}
          submitLabel="Enviar soporte"
          uploadPath={`${PATH}/uploads`}
          run={(input, csrfToken) =>
            api.post(`${PATH}/${entry.item}/supports`, {
              body: { file_id: input.fileId },
              csrfToken,
              version: entry.version,
            })
          }
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

function entryRow(entry: MyFileEntry): HrRow {
  return {
    code: entry.number === null ? null : String(entry.number),
    title: entry.label,
    detail:
      entry.rejection_reason === null ? null : (
        <span className="text-destructive">Rechazado: {entry.rejection_reason}</span>
      ),
    status: <Badge tone={FILE_ITEM_TONE[entry.status]}>{FILE_ITEM_STATUS[entry.status]}</Badge>,
    mark: `${entry.status}:${String(entry.version)}`,
    content:
      entry.can_submit || entry.own_support ? (
        <RowActions>
          <SubmitOwnSupport entry={entry} />
          {entry.own_support ? <OpenOwnSupport entry={entry} /> : null}
        </RowActions>
      ) : null,
  };
}

export function ProfileFile(): JSX.Element {
  const query = useHrQuery(PATH, myFileResponseSchema);
  return (
    <HighlightCard title="Mi historia laboral">
      <p className="mb-3 text-sm">
        Los soportes que pide la lista RE-GTH-002 y su estado. Suba los que tenga pendientes.
      </p>
      <QueryState query={query} loadingLabel="Cargando su historia laboral">
        {({ data }) => (
          <HrRows
            label="Mi historia laboral"
            items={data}
            empty=""
            keyOf={(entry) => entry.item}
            rowOf={entryRow}
          />
        )}
      </QueryState>
    </HighlightCard>
  );
}
