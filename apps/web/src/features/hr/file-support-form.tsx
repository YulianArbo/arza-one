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
}

function NoteField(props: {
  readonly id: string;
  readonly value: string;
  readonly onValue: (value: string) => void;
}): JSX.Element {
  return (
    <FormField
      id={props.id}
      name="note"
      label="Observación (opcional)"
      value={props.value}
      maxLength={500}
      onChange={(event) => {
        props.onValue(event.target.value);
      }}
    />
  );
}

/** El estado del archivo que se sube, con su función estable para el selector. */
function useEvidence(): [EvidenceState, (state: EvidenceState) => void] {
  const [file, setFile] = useState<EvidenceState>(NO_FILE);
  const onFile = useCallback((state: EvidenceState) => {
    setFile(state);
  }, []);
  return [file, onFile];
}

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
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const action = useHrAction(props.run, props.onDone);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(file.fileId === null ? 'Adjunte el soporte y espere a que quede disponible.' : null);
    const trimmed = note.trim();
    if (file.fileId !== null) action.execute({ fileId: file.fileId, note: trimmed || null });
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
      {props.withNote ? <NoteField id={`${props.id}-nota`} value={note} onValue={setNote} /> : null}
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
