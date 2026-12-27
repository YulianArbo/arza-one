'use client';

import type { Entry } from '@arza/contracts';
import { FormField } from '@arza/ui';
import { useCallback, type JSX } from 'react';

import { ClientCompanyPicker } from '../administration/client-company-picker';
import { EvidencePicker, type EvidenceState } from '../sst/evidence-picker';
import type { EntryValues } from './entry-values';

// Cliente de un proyecto y su autorización para mostrarlo (B49, E6, decisión 3).

interface Props {
  readonly entry: Entry | null;
  readonly values: EntryValues;
  readonly problems: Readonly<Record<string, string>>;
  readonly change: (patch: Partial<EntryValues>) => void;
  readonly onBusy: (busy: boolean) => void;
}

function AuthorizationFields({ values, problems, change, onBusy }: Props): JSX.Element {
  const attached = values.client_authorization_file_id !== null;
  const attach = useCallback(
    (state: EvidenceState) => {
      onBusy(state.busy);
      if (state.fileId !== null) change({ client_authorization_file_id: state.fileId });
    },
    [change, onBusy],
  );
  return (
    <>
      <FormField
        id="contenido-autorizado"
        label="Fecha de la autorización"
        required={false}
        type="date"
        value={values.client_authorized_on}
        error={problems['client_authorized_on'] ?? null}
        onChange={(event) => {
          change({ client_authorized_on: event.target.value });
        }}
      />
      <EvidencePicker
        id="contenido-autorizacion"
        label={`Autorización firmada${attached ? ' (ya adjunta; elija otra para cambiarla)' : ''}`}
        accept="application/pdf,image/png,image/jpeg"
        onChange={attach}
      />
    </>
  );
}

export function EntryClientFields(props: Props): JSX.Element {
  const { values, problems, change } = props;
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">
        Cliente (si el proyecto es de un cliente)
      </legend>
      <ClientCompanyPicker
        prefix="contenido"
        hint="No se muestra en el sitio. Sin su autorización, el proyecto no se aprueba."
        current={props.entry?.client ?? null}
        value={values.client_party_id}
        error={problems['client_party_id'] ?? null}
        onChange={(client_party_id) => {
          // Otra empresa necesita su propia autorización.
          props.onBusy(false);
          change({
            client_party_id,
            client_authorized_on: '',
            client_authorization_file_id: null,
          });
        }}
      />
      {values.client_party_id === '' ? null : (
        <AuthorizationFields key={values.client_party_id} {...props} />
      )}
    </fieldset>
  );
}
