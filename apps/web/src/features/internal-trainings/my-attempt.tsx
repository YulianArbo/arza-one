'use client';

import {
  ownInternalTrainingDetailSchema,
  trainingAttemptSchema,
  type TrainingAttempt,
} from '@arza/contracts';
import { Alert, AlertDescription, AlertTitle, Button, PageHeader } from '@arza/ui';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useCallback, useEffect, useRef, type JSX } from 'react';

import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote } from '../hr/hr-block';
import { HR_QUERY_ROOT, useHrQuery } from '../hr/hr-queries';
import { AttemptFacts, AttemptReview } from './attempt-review';
import { AttemptRunner } from './attempt-runner';
import { MY_TRAININGS, OWN_PATH } from './training-access';

// Un intento propio (B53): abierto, se responde; enviado, se ve su resultado. Es la misma dirección:
// recargar la página sigue donde iba.

interface IdsProps {
  readonly trainingId: string;
  readonly attemptId: string;
}

type Result = NonNullable<TrainingAttempt['result']>;

/** Las correctas llegan en null mientras no se puedan mostrar. */
function hidesAnswers({ review }: Result): boolean {
  return review.every(({ is_correct: isCorrect }) => isCorrect === null);
}

function AttemptOutcome({ result }: { readonly result: Result }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  const score = `Su nota es ${String(result.score)} %.`;
  return (
    <div ref={box} tabIndex={-1} className="flex flex-col gap-8 outline-none">
      <Alert tone={result.passed ? 'success' : 'warning'}>
        <AlertTitle>{result.passed ? 'Aprobó el cuestionario' : 'Aún no aprueba'}</AlertTitle>
        <AlertDescription>
          {result.passed ? `${score} Ya terminó esta capacitación.` : score}
        </AlertDescription>
      </Alert>
      <HrBlock id="resultado" title="Resultado" card>
        <AttemptFacts result={result} />
      </HrBlock>
      <HrBlock id="respuestas" title="Lo que respondió" card>
        {hidesAnswers(result) ? (
          <HrNote>
            Las respuestas correctas las ve quien aprueba; los demás, cuando se cierre la
            capacitación. Depende de que quien la cargó lo haya permitido.
          </HrNote>
        ) : null}
        <AttemptReview result={result} />
      </HrBlock>
    </div>
  );
}

/** Deja en pantalla lo que respondió el servidor y refresca lo demás. */
function useFinished(path: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (attempt: TrainingAttempt) => {
      queryClient.setQueryData([...HR_QUERY_ROOT, path], attempt);
      void queryClient.invalidateQueries({ queryKey: HR_QUERY_ROOT });
    },
    [path, queryClient],
  );
}

export function MyAttempt({ trainingId, attemptId }: IdsProps): JSX.Element {
  const base = `${MY_TRAININGS}/${trainingId}`;
  const path = `${base}/attempts/${attemptId}`;
  const training = useHrQuery(base, ownInternalTrainingDetailSchema);
  const query = useHrQuery(path, trainingAttemptSchema);
  const onFinished = useFinished(path);
  return (
    <div className="arza-touch flex flex-col gap-8">
      <PageHeader title={training.data?.title ?? 'Cuestionario'} />
      <QueryState query={query} loadingLabel="Cargando el cuestionario">
        {(attempt) =>
          attempt.result === null ? (
            <AttemptRunner
              key={attempt.id}
              path={path}
              attempt={attempt}
              deadline={
                attempt.seconds_left === null
                  ? null
                  : query.dataUpdatedAt + attempt.seconds_left * 1000
              }
              onFinished={onFinished}
            />
          ) : (
            <AttemptOutcome result={attempt.result} />
          )
        }
      </QueryState>
      <Button asChild variant="outline" className="self-start">
        <Link href={`${OWN_PATH}/${trainingId}`}>
          <ActionIcon label="Volver" />
          Volver a la capacitación
        </Link>
      </Button>
    </div>
  );
}
