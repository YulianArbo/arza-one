'use client';

import {
  TRAINING_QUESTION_KINDS,
  trainingQuestionKindSchema,
  type InternalTrainingDetail,
  type SaveTrainingQuestion,
  type TrainingQuestion,
} from '@arza/contracts';
import { SelectField, TextareaField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { FormSummary } from '../../components/form-summary';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { NewRecord } from '../finance/ledger-ui';
import { optionsOf } from '../hr/hr-dialog';
import { useHrAction } from '../hr/hr-queries';
import { checkDraft, draftOf, type QuestionDraft } from './question-draft';
import { QuestionRows } from './question-rows';
import { TRAININGS } from './training-access';

// Escribir o corregir una pregunta del cuestionario (B53), con su respuesta correcta.

interface PartProps {
  readonly draft: QuestionDraft;
  readonly problems: Readonly<Record<string, string>>;
  readonly change: (part: Partial<QuestionDraft>) => void;
}

const SUMMARY = [
  { field: 'prompt', id: 'pregunta-prompt', label: 'Pregunta' },
  { field: 'options', id: 'pregunta-options', label: 'Respuestas' },
  { field: 'correct', id: 'pregunta-options', label: 'Respuesta correcta' },
  { field: 'explanation', id: 'pregunta-explanation', label: 'Explicación' },
];
const POINTS = { 1: '1 punto', 2: '2 puntos', 3: '3 puntos' };
const TRUTH = { true: 'Verdadero', false: 'Falso' };

function PromptFields({ draft, problems, change }: PartProps): JSX.Element {
  return (
    <>
      <SelectField
        id="pregunta-kind"
        label="Clase de pregunta"
        value={draft.kind}
        options={optionsOf(TRAINING_QUESTION_KINDS)}
        onChange={(event) => {
          change({ kind: trainingQuestionKindSchema.parse(event.target.value) });
        }}
      />
      <TextareaField
        id="pregunta-prompt"
        label={draft.kind === 'complete' ? 'Frase' : 'Pregunta'}
        value={draft.prompt}
        error={problems['prompt'] ?? null}
        hint={draft.kind === 'complete' ? 'Escriba ___ donde va la palabra.' : undefined}
        onChange={(event) => {
          change({ prompt: event.target.value });
        }}
      />
    </>
  );
}

function AnswerFields({ draft, problems, change }: PartProps): JSX.Element {
  const { kind, rows, truth } = draft;
  if (kind !== 'true_false') {
    return (
      <QuestionRows
        kind={kind}
        rows={rows}
        problems={problems}
        onChange={(changed) => {
          change({ rows: changed });
        }}
      />
    );
  }
  return (
    <SelectField
      id="pregunta-options"
      label="Respuesta correcta"
      value={truth}
      error={problems['correct']}
      options={[{ value: '', label: 'Seleccione…' }, ...optionsOf(TRUTH)]}
      onChange={(event) => {
        const { value } = event.target;
        change({ truth: value === 'true' || value === 'false' ? value : '' });
      }}
    />
  );
}

function WorthFields({ draft, problems, change }: PartProps): JSX.Element {
  return (
    <>
      <SelectField
        id="pregunta-points"
        label="Cuánto vale"
        value={draft.points}
        options={optionsOf(POINTS)}
        onChange={(event) => {
          change({ points: event.target.value });
        }}
      />
      <TextareaField
        id="pregunta-explanation"
        label="Explicación (opcional)"
        hint="La persona la lee junto con la respuesta correcta."
        value={draft.explanation}
        error={problems['explanation'] ?? null}
        onChange={(event) => {
          change({ explanation: event.target.value });
        }}
      />
    </>
  );
}

interface FormProps {
  readonly training: InternalTrainingDetail;
  readonly question?: TrainingQuestion | undefined;
}

/** Agrega la pregunta o guarda su corrección, con la versión de la capacitación. */
function useSaveQuestion({ training, question }: FormProps, onDone: () => void) {
  const api = useApiClient();
  const path = `${TRAININGS}/${training.id}/questions`;
  const { version } = training;
  return useHrAction<SaveTrainingQuestion>(async (content, csrfToken) => {
    const options = { body: { content }, csrfToken, version };
    if (question === undefined) await api.post(path, options);
    else await api.patch(`${path}/${question.id}`, options);
  }, onDone);
}

function QuestionForm(props: FormProps & { readonly onDone: () => void }): JSX.Element {
  const [draft, setDraft] = useState(() => draftOf(props.question?.content));
  const [problems, setProblems] = useState<Readonly<Record<string, string>>>({});
  const save = useSaveQuestion(props, props.onDone);
  const change = (part: Partial<QuestionDraft>): void => {
    setDraft((current) => ({ ...current, ...part }));
  };
  const parts = { draft, problems, change };
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const checked = checkDraft(draft);
        setProblems('problems' in checked ? checked.problems : {});
        if ('content' in checked) save.execute(checked.content);
      }}
    >
      <FormSummary problems={problems} fields={SUMMARY} />
      <PromptFields {...parts} />
      <AnswerFields {...parts} />
      <WorthFields {...parts} />
      {save.error === null ? null : <FormError error={save.error} />}
      <SubmitButton
        pending={save.pending}
        failed={save.error !== null}
        pendingLabel="Guardando…"
        label="Guardar pregunta"
      />
      {save.dialog}
    </form>
  );
}

export function AddQuestion(props: {
  readonly training: InternalTrainingDetail;
  /** Es lo que sigue en el borrador. */
  readonly first: boolean;
}): JSX.Element {
  const { training, first } = props;
  return (
    <NewRecord
      allowed
      variant={first ? 'primary' : 'outline'}
      label="Agregar pregunta"
      title="Agregar pregunta"
      description="La plataforma la califica sola: vale completa o no vale."
    >
      {(close) => <QuestionForm training={training} onDone={close} />}
    </NewRecord>
  );
}

export function EditQuestion(props: {
  readonly training: InternalTrainingDetail;
  readonly question: TrainingQuestion;
}): JSX.Element {
  const { training, question } = props;
  return (
    <NewRecord
      allowed
      variant="outline"
      label="Editar"
      ariaLabel={`Editar la pregunta ${String(question.position)}`}
      title={`Editar la pregunta ${String(question.position)}`}
      description="Mientras la capacitación sea borrador, puede corregirla."
    >
      {(close) => <QuestionForm training={training} question={question} onDone={close} />}
    </NewRecord>
  );
}
