'use client';

import { Button, DialogFooter, FormField } from '@arza/ui';
import type { Entry, EntryEditorStep, EntryReviewStep, EntryStatus } from '@arza/contracts';
import { useState, type JSX, type SubmitEvent } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { ActionIcon } from '../../lib/ui/action-icon';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { bogotaInstant } from '../crm/activity-forms';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { EntryArticle } from '../site/entry-article';
import { EntryForm } from './entry-form';
import {
  ENTRIES_PATH,
  useAuthorizationDownload,
  useEntryMove,
  type EntryMove,
} from './entry-queries';

// Pasos de un proyecto o una noticia (B49, E6): cada persona ve los que su permiso y el estado
// permiten. La API vuelve a revisarlos.

interface Props {
  readonly entry: Entry;
}

interface Step {
  readonly label: string;
  readonly question: string;
  readonly description: string;
  readonly move: EntryMove;
  /** Lo que sigue en su camino; los demás pasos quedan secundarios. */
  readonly next?: true;
}

const edit = (step: EntryEditorStep): EntryMove => ({ group: 'edit', body: { step } });
const review = (step: EntryReviewStep): EntryMove => ({ group: 'review', body: { step } });

const SUBMIT: Step = {
  label: 'Enviar a revisión',
  question: '¿Enviar a revisión',
  description: 'Otra persona lo revisará. Mientras tanto no se edita.',
  move: edit('submit'),
  next: true,
};
const REOPEN: Step = {
  label: 'Volver a borrador',
  question: '¿Volver a borrador',
  description: 'Se podrá editar y necesitará una aprobación nueva.',
  move: edit('reopen'),
};
const APPROVE: Step = {
  label: 'Aprobar',
  question: '¿Aprobar',
  description: 'Quedará listo para publicar. Si es de un cliente, revise antes su autorización.',
  move: review('approve'),
  next: true,
};
const REJECT: Step = {
  label: 'Devolver',
  question: '¿Devolver a borrador',
  description: 'Quien lo redactó podrá corregirlo y enviarlo de nuevo.',
  move: review('reject'),
};
const WITHDRAW: Step = {
  label: 'Retirar',
  question: '¿Retirar del sitio',
  description: 'Deja de verse enseguida, también si estaba programado.',
  move: review('withdraw'),
};

/** Pasos con confirmación según el estado; publicar tiene su propio diálogo. */
const EDITOR_STEPS: Readonly<Partial<Record<EntryStatus, readonly Step[]>>> = {
  draft: [SUBMIT],
  in_review: [REOPEN],
  withdrawn: [REOPEN],
};
const REVIEWER_STEPS: Readonly<Partial<Record<EntryStatus, readonly Step[]>>> = {
  in_review: [APPROVE, REJECT],
  approved: [REJECT],
  published: [WITHDRAW],
};

function StepButton({ entry, step }: Props & { readonly step: Step }): JSX.Element {
  const action = useEntryMove(entry);
  return (
    <>
      <ConfirmActionButton
        size="sm"
        variant={step.next ? 'primary' : 'outline'}
        label={step.label}
        title={`${step.question} «${entry.title}»?`}
        description={step.description}
        confirmLabel={`Sí, ${step.label.toLowerCase()}`}
        disabled={action.pending}
        onConfirm={() => {
          action.execute(step.move);
        }}
      />
      {action.error === null ? null : <FormError error={action.error} />}
      {action.dialog}
    </>
  );
}

function PublishForm({ entry, onDone }: Props & { readonly onDone: () => void }): JSX.Element {
  const action = useEntryMove(entry, onDone);
  const [when, setWhen] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    action.execute({ group: 'publish', body: { publish_at: bogotaInstant(when) } });
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {action.error === null ? null : <FormError error={action.error} />}
      <FormField
        id="contenido-publicar"
        label="Publicar desde (opcional)"
        type="datetime-local"
        hint="Hora de Colombia. Vacío, se publica ya; con una fecha futura, no se ve antes."
        value={when}
        onChange={(event) => {
          setWhen(event.target.value);
        }}
      />
      <DialogFooter>
        <SubmitButton label="Publicar" pendingLabel="Publicando…" pending={action.pending} />
      </DialogFooter>
      {action.dialog}
    </form>
  );
}

function AuthorizationButton({ entry }: Props): JSX.Element {
  const download = useAuthorizationDownload(entry);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        action="Ver autorización"
        pending={download.pending}
        failed={download.error !== null}
        disabled={download.pending}
        onClick={() => {
          download.execute(undefined);
        }}
      >
        {download.pending ? null : <ActionIcon label="Ver autorización" />}
        Ver autorización
      </Button>
      {download.error === null ? null : <FormError error={download.error} />}
      {download.dialog}
    </>
  );
}

function Preview({ entry }: Props): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Vista previa"
      triggerAriaLabel={`Vista previa de ${entry.title}`}
      variant="outline"
      title="Vista previa"
      description="Así se verá en el sitio."
    >
      {() => (
        <EntryArticle
          entry={entry}
          imagePath={entry.image_file_id === null ? null : `${ENTRIES_PATH}/${entry.id}/image`}
        />
      )}
    </RecordDialog>
  );
}

function EditorActions({ entry }: Props): JSX.Element {
  return (
    <>
      {entry.status === 'draft' ? (
        <RecordDialog
          triggerLabel="Editar"
          triggerAriaLabel={`Editar ${entry.title}`}
          variant="outline"
          title={`Editar «${entry.title}»`}
          description="Se guarda sin publicarse."
        >
          {(close) => <EntryForm kind={entry.kind} entry={entry} onSaved={close} />}
        </RecordDialog>
      ) : null}
      {(EDITOR_STEPS[entry.status] ?? []).map((step) => (
        <StepButton key={step.label} entry={entry} step={step} />
      ))}
    </>
  );
}

function ReviewerActions({ entry }: Props): JSX.Element {
  return (
    <>
      {entry.status === 'approved' ? (
        <RecordDialog
          triggerLabel="Publicar"
          triggerAriaLabel={`Publicar ${entry.title}`}
          size="sm"
          title={`Publicar «${entry.title}»`}
          description="Cualquier visitante del sitio lo podrá ver."
        >
          {(close) => <PublishForm entry={entry} onDone={close} />}
        </RecordDialog>
      ) : null}
      {(REVIEWER_STEPS[entry.status] ?? []).map((step) => (
        <StepButton key={step.label} entry={entry} step={step} />
      ))}
    </>
  );
}

export function EntryActions({ entry }: Props): JSX.Element {
  const permissions = usePermissions();
  return (
    <div className="flex flex-wrap items-start gap-2">
      <Preview entry={entry} />
      {entry.client_authorization_file_id === null ? null : <AuthorizationButton entry={entry} />}
      {permissions.can('web.entry.manage') ? <EditorActions entry={entry} /> : null}
      {permissions.can('web.entry.publish') ? <ReviewerActions entry={entry} /> : null}
    </div>
  );
}
