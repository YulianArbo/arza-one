'use client';

import { FormField } from '@arza/ui';
import { useCallback, useState, type JSX, type SubmitEvent } from 'react';

import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { EvidencePicker, type EvidenceState } from '../sst/evidence-picker';
import { FormProblem } from '../sst/form-problem';
import { useHrAction } from './hr-queries';

// Subir el soporte de un ítem de la historia laboral sin pasar por Archivos (B51, E3): el archivo
// se sube, el antivirus lo revisa y solo cuando queda disponible se puede enviar.

const ACCEPTED = 'application/pdf,image/jpeg,image/png';
const NO_FILE: EvidenceState = { fileId: null, busy: false };

export interface SupportInput {
  readonly fileId: string;
  readonly note: string | null;
  /** Vencimiento del soporte, si se escribió (B52). */
  readonly expiresOn: string | null;
}

/** El estado del archivo que se sube, con su función estable para el selector. */
function useEvidence(): [EvidenceState, (state: EvidenceState) => void] {
  const [file, setFile] = useState<EvidenceState>(NO_FILE);
  const onFile = useCallback((state: EvidenceState) => {
    setFile(state);
  }, []);
  return [file, onFile];
}

/** Vencimiento y observación del soporte; se leen al enviar. */
function SupportDetails({ id }: { readonly id: string }): JSX.Element {
  return (
    <>
      <FormField id={`${id}-nota`} name="note" label="Observación (opcional)" maxLength={500} />
      <FormField
        id={`${id}-vence`}
        name="expires_on"
        type="date"
        label="Fecha de vencimiento (opcional)"
        hint="Solo si el documento vence, como una licencia o un certificado."
      />
    </>
  );
}

function detailsOf(form: HTMLFormElement): Omit<SupportInput, 'fileId'> {
  const values = new FormData(form);
  const read = (name: string) => {
    const value = values.get(name);
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
  };
  return { note: read('note'), expiresOn: read('expires_on') };
}

const NO_SUPPORT = 'Adjunte el soporte y espere a que quede disponible.';

export function FileSupportForm(props: {
  readonly id: string;
  readonly label: string;
  readonly withNote: boolean;
  readonly submitLabel: string;
  readonly uploadPath?: string;
  readonly run: (input: SupportInput, csrfToken: string) => Promise<unknown>;
  readonly onDone: () => void;
}): JSX.Element {
  const [file, onFile] = useEvidence();
  const [problem, setProblem] = useState<string | null>(null);
  const action = useHrAction(props.run, props.onDone);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(file.fileId === null ? NO_SUPPORT : null);
    if (file.fileId === null) return;
    action.execute({ fileId: file.fileId, ...detailsOf(event.currentTarget) });
  };
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
      <EvidencePicker
        id={props.id}
        label={props.label}
        accept={ACCEPTED}
        onChange={onFile}
        uploadPath={props.uploadPath}
      />
      {props.withNote ? <SupportDetails id={props.id} /> : null}
      <FormProblem text={problem} />
      {action.error === null ? null : <FormError error={action.error} />}
      <SubmitButton
        label={props.submitLabel}
        pendingLabel="Guardando…"
        pending={action.pending || file.busy}
      />
      {action.dialog}
    </form>
  );
}
