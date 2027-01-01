'use client';

import { trainingAttemptSchema, type TrainingAttempt } from '@arza/contracts';
import { Button, ProgressStrips } from '@arza/ui';
import { useEffect, useRef, useState, type JSX } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { clockText } from '../breaks/break-time';
import { AnswerField, isAnswered } from './answer-field';
import { useAttemptAnswers, type AttemptAnswers, type SaveState } from './attempt-answers';

// Responder el cuestionario (B53): una pregunta a la vez. Al llegar a cero el tiempo, se envía solo
// lo respondido; quien manda es el reloj del servidor.

const TICK_MS = 500;
/** Con más preguntas, una franja por cada una ya no se distingue. */
const MAX_STRIPS = 30;

interface RunnerProps {
  /** Ruta del intento en la API. */
  readonly path: string;
  readonly attempt: TrainingAttempt;
  /** Cuándo se acaba, en la hora del equipo; null sin límite. */
  readonly deadline: number | null;
  readonly onFinished: (attempt: TrainingAttempt) => void;
}

const SAVE_TEXT: Readonly<Record<SaveState, string>> = {
  saved: 'Lo que responde queda guardado.',
  saving: 'Guardando…',
  offline: 'Sin conexión. Siga respondiendo: se guarda cuando vuelva la señal.',
  failed: 'No pudimos guardar la última respuesta. Recargue la página para seguir.',
};

/** Segundos que quedan; null sin límite. */
function useSecondsLeft(deadline: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [deadline]);
  return deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** Envía todo lo respondido; enviarlo dos veces no gasta dos intentos. */
function useSubmit({ path, onFinished }: RunnerProps, saved: AttemptAnswers) {
  const api = useApiClient();
  return useAdminAction<undefined, TrainingAttempt>({
    run: (_args, csrfToken) =>
      api.post(`${path}/actions/submit`, {
        body: {
          answers: Object.entries(saved.answers).map(([question_id, selected]) => ({
            question_id,
            selected,
          })),
        },
        csrfToken,
        schema: trainingAttemptSchema,
      }),
    invalidate: [],
    successMessage: null,
    onSuccess: (attempt) => {
      saved.forget();
      onFinished(attempt);
    },
  });
}

function TimeLeft({ seconds }: { readonly seconds: number }): JSX.Element {
  return (
    <p role="timer" className="font-semibold tabular-nums">
      Le quedan {clockText(seconds)}
    </p>
  );
}

function Progress(props: {
  readonly attempt: TrainingAttempt;
  readonly index: number;
  readonly answers: AttemptAnswers['answers'];
}): JSX.Element {
  const { attempt, index, answers } = props;
  const total = attempt.questions.length;
  const label = `Pregunta ${String(index + 1)} de ${String(total)}`;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      {total > MAX_STRIPS ? null : (
        <ProgressStrips
          label={label}
          strips={attempt.questions.map(({ id }, at) => {
            if (at === index) return 'review';
            return isAnswered(answers[id]) ? 'done' : 'empty';
          })}
        />
      )}
    </div>
  );
}

function missingText(missing: number): string {
  if (missing === 0) return 'Respondió todas las preguntas. Después de enviar no puede cambiarlas.';
  const left = missing === 1 ? '1 pregunta' : `${String(missing)} preguntas`;
  return `Le falta responder ${left}: cuentan como incorrectas. Después de enviar no puede cambiarlas.`;
}

interface StepsProps {
  readonly index: number;
  readonly total: number;
  readonly missing: number;
  readonly pending: boolean;
  readonly onGo: (index: number) => void;
  readonly onSubmit: () => void;
}

function Steps({ index, total, missing, pending, onGo, onSubmit }: StepsProps): JSX.Element {
  const go = (label: string, by: 1 | -1) => (
    <Button
      type="button"
      variant={by === 1 ? 'primary' : 'outline'}
      disabled={pending}
      onClick={() => {
        onGo(index + by);
      }}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {index === 0 ? null : go('Anterior', -1)}
      {index < total - 1 ? (
        go('Siguiente', 1)
      ) : (
        <ConfirmActionButton
          variant="primary"
          label="Enviar respuestas"
          pendingLabel="Enviando…"
          title="Enviar sus respuestas"
          description={missingText(missing)}
          confirmLabel="Sí, enviar"
          pending={pending}
          disabled={pending}
          onConfirm={onSubmit}
        />
      )}
    </div>
  );
}

/** Lo que se ve al acabarse el tiempo, mientras llega el resultado. */
function TimeOver(props: {
  readonly pending: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="font-semibold">
        Se acabó el tiempo. Se califica lo que alcanzó a responder.
      </p>
      {props.error === null ? null : <FormError error={props.error} />}
      <Button
        type="button"
        className="self-start"
        pending={props.pending}
        disabled={props.pending}
        onClick={props.onRetry}
      >
        Ver mi resultado
      </Button>
    </div>
  );
}

/** Pregunta actual; al cambiar, el foco pasa a su enunciado. */
function useCurrentQuestion(attempt: TrainingAttempt) {
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index]);
  const go = (to: number): void => {
    moved.current = true;
    setIndex(to);
  };
  return { index, go, heading, question: attempt.questions[index] };
}

/** Envía solo, una vez, cuando el tiempo llega a cero. */
function useAutoSubmit(isOver: boolean, execute: (args: undefined) => void): void {
  const sent = useRef(false);
  useEffect(() => {
    if (!isOver || sent.current) return;
    sent.current = true;
    execute(undefined);
  }, [isOver, execute]);
}

interface QuestionStepProps {
  readonly attempt: TrainingAttempt;
  readonly saved: AttemptAnswers;
  readonly seconds: number | null;
  readonly submit: { readonly pending: boolean; readonly error: unknown };
  readonly onSubmit: () => void;
}

/** La pregunta en que va, con su avance y sus botones. */
function QuestionStep(props: QuestionStepProps): JSX.Element | null {
  const { attempt, saved, seconds, submit, onSubmit } = props;
  const { index, go, heading, question } = useCurrentQuestion(attempt);
  const { answers, answer, state } = saved;
  if (question === undefined) return null;
  return (
    <>
      {seconds === null ? null : <TimeLeft seconds={seconds} />}
      <Progress attempt={attempt} index={index} answers={answers} />
      <AnswerField
        key={question.id}
        question={question}
        selected={answers[question.id] ?? []}
        heading={heading}
        onChange={(selected) => {
          answer(question.id, selected);
        }}
      />
      <p role="status" className="text-[0.8125rem] text-muted-foreground">
        {SAVE_TEXT[state]}
      </p>
      {submit.error === null ? null : <FormError error={submit.error} />}
      <Steps
        index={index}
        total={attempt.questions.length}
        missing={attempt.questions.filter(({ id }) => !isAnswered(answers[id])).length}
        pending={submit.pending}
        onGo={go}
        onSubmit={onSubmit}
      />
    </>
  );
}

export function AttemptRunner(props: RunnerProps): JSX.Element {
  const saved = useAttemptAnswers(props);
  const submit = useSubmit(props, saved);
  const seconds = useSecondsLeft(props.deadline);
  useAutoSubmit(seconds === 0, submit.execute);
  const send = (): void => {
    submit.execute(undefined);
  };
  return (
    <section
      aria-label="Cuestionario"
      className="arza-highlight flex max-w-3xl flex-col gap-6 rounded-xl border bg-card p-4 sm:p-6"
    >
      {seconds === 0 ? (
        <TimeOver pending={submit.pending} error={submit.error} onRetry={send} />
      ) : (
        <QuestionStep attempt={props.attempt} {...{ saved, seconds, submit }} onSubmit={send} />
      )}
      {submit.dialog}
    </section>
  );
}
