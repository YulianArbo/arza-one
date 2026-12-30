'use client';

import {
  downloadLinkResponseSchema,
  FILE_ITEM_STATUS,
  reviewFileSupportSchema,
  updateFileEntrySchema,
  withdrawFileSupportSchema,
  type FileEntry,
} from '@arza/contracts';
import { Button } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { NewRecord } from '../finance/ledger-ui';
import { FileSupportForm } from './file-support-form';
import { HrForm, type HrField } from './hr-form';
import { useHrAction } from './hr-queries';

// Acciones de Talento Humano sobre un ítem de la historia laboral (B51, E3).

const MANUAL_STATUS = ['pending', 'received', 'not_applicable'] as const;
const REVIEW_FIELDS: readonly HrField[] = [
  {
    key: 'decision',
    label: 'Decisión',
    options: [
      { value: 'received', label: 'Recibido' },
      { value: 'rejected', label: 'Rechazado' },
    ],
  },
  { key: 'reason', label: 'Motivo del rechazo', required: false },
];

function itemPath(employeeId: string, entry: FileEntry): string {
  return `/v1/hr/employees/${employeeId}/file/${entry.item}`;
}

/** Texto opcional del formulario: vacío viaja como nulo. */
function optionalText(value: string | undefined): string | null {
  return value === undefined || value.trim() === '' ? null : value;
}

/** Abre el soporte vigente del ítem en la misma pestaña. */
export function OpenCurrentSupport(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
}): JSX.Element | null {
  const api = useApiClient();
  const open = useHrAction<undefined, { url: string }>(
    (_, csrfToken) =>
      api.post(`${itemPath(props.employeeId, props.entry)}/download-link`, {
        body: {},
        csrfToken,
        schema: downloadLinkResponseSchema,
      }),
    ({ url }) => {
      window.open(url, '_self');
    },
  );
  if (!props.entry.has_support) return null;
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Abrir soporte de ${props.entry.label}`}
        pending={open.pending}
        failed={open.error !== null}
        disabled={open.pending}
        onClick={() => {
          open.execute(undefined);
        }}
      >
        Abrir soporte
      </Button>
      {open.error === null ? null : <FormError error={open.error} />}
      {open.dialog}
    </>
  );
}

export function AttachSupport(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  const { entry } = props;
  return (
    <NewRecord
      allowed={props.allowed && entry.status !== 'in_review'}
      // Con el ítem pendiente, adjuntar es la acción que sigue.
      variant={entry.status === 'pending' ? 'primary' : 'outline'}
      label={entry.has_support ? 'Reemplazar' : 'Adjuntar'}
      ariaLabel={`${entry.has_support ? 'Reemplazar' : 'Adjuntar'} el soporte de ${entry.label}`}
      title={entry.label}
      description="El soporte queda recibido. Si ya había uno, pasa al historial de versiones."
    >
      {(close) => (
        <FileSupportForm
          id={`soporte-${entry.item}`}
          label="Soporte (PDF o imagen)"
          withNote
          submitLabel="Adjuntar soporte"
          run={(input, csrfToken) =>
            api.post(`${itemPath(props.employeeId, entry)}/supports`, {
              body: { file_id: input.fileId, note: input.note, expires_on: input.expiresOn },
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

export function ReviewSupport(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  const { entry } = props;
  return (
    <NewRecord
      allowed={props.allowed && entry.status === 'in_review'}
      label="Revisar"
      ariaLabel={`Revisar el soporte de ${entry.label}`}
      title={`Revisar: ${entry.label}`}
      description="Abra el soporte que subió el colaborador. Si lo rechaza, escriba el motivo: el ítem vuelve a pendiente y el colaborador lo ve."
    >
      {(close) => (
        <HrForm
          fields={REVIEW_FIELDS}
          schema={reviewFileSupportSchema}
          prepare={(values) => ({ ...values, reason: optionalText(values['reason']) })}
          run={(body, csrfToken) =>
            api.post(`${itemPath(props.employeeId, entry)}/actions/review`, {
              body,
              csrfToken,
              version: entry.version,
            })
          }
          label="Guardar revisión"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

function statusFields(entry: FileEntry): readonly HrField[] {
  return [
    {
      key: 'status',
      label: 'Estado',
      value: entry.default_source === null ? entry.status : 'pending',
      options: MANUAL_STATUS.map((value) => ({ value, label: FILE_ITEM_STATUS[value] })),
    },
    {
      key: 'note',
      label: 'Observación o justificación',
      required: false,
      value: entry.note ?? '',
    },
  ];
}

export function EditFileStatus(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  const { entry } = props;
  return (
    <NewRecord
      allowed={props.allowed && entry.status !== 'in_review'}
      variant="outline"
      label="Marcar estado"
      ariaLabel={`Marcar estado de ${entry.label}`}
      title={entry.label}
      description="«No aplica» exige justificación. «Recibido» sin soporte sirve para los datos que ya están en la ficha."
    >
      {(close) => (
        <HrForm
          fields={statusFields(entry)}
          schema={updateFileEntrySchema}
          prepare={(values) => ({ ...values, note: optionalText(values['note']) })}
          run={(body, csrfToken) =>
            api.put(itemPath(props.employeeId, entry), { body, csrfToken, version: entry.version })
          }
          label="Guardar estado"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

export function WithdrawSupport(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  const { entry } = props;
  return (
    <NewRecord
      allowed={props.allowed}
      variant="outline"
      label="Retirar"
      ariaLabel={`Retirar el soporte de ${entry.label}`}
      title={`Retirar el soporte: ${entry.label}`}
      description="El ítem vuelve a pendiente y la versión retirada queda en el historial con su motivo. Se le pedirá confirmar su identidad."
    >
      {(close) => (
        <HrForm
          fields={[{ key: 'reason', label: 'Motivo del retiro' }]}
          schema={withdrawFileSupportSchema}
          run={(body, csrfToken) =>
            api.post(`${itemPath(props.employeeId, entry)}/actions/withdraw`, {
              body,
              csrfToken,
              version: entry.version,
            })
          }
          label="Retirar soporte"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}
