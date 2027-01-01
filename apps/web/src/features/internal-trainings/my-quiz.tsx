'use client';

import {
  trainingAttemptSchema,
  type OwnInternalTrainingDetail,
  type OwnTrainingQuiz,
  type TrainingAttempt,
} from '@arza/contracts';
import { Badge, Button, FactList } from '@arza/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { minutesText } from '../breaks/break-time';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { MY_TRAININGS, OWN_PATH } from './training-access';

// El cuestionario visto por quien recibe la capacitación (B53): cómo es, cómo va y sus intentos.

interface QuizProps {
  readonly training: OwnInternalTrainingDetail;
  readonly quiz: OwnTrainingQuiz;
}

const attemptPath = (trainingId: string, attemptId: string): string =>
  `${OWN_PATH}/${trainingId}/intentos/${attemptId}`;

/** Empieza un intento o sigue el que tiene abierto; pedirlo dos veces no gasta dos. */
export function AnswerQuiz({ training, quiz }: QuizProps): JSX.Element | null {
  const api = useApiClient();
  const router = useRouter();
  const start = useAdminAction<undefined, TrainingAttempt>({
    run: (_args, csrfToken) =>
      api.post(`${MY_TRAININGS}/${training.id}/attempts`, {
        body: {},
        csrfToken,
        schema: trainingAttemptSchema,
      }),
    invalidate: [],
    successMessage: null,
    onSuccess: ({ id }) => {
      router.push(attemptPath(training.id, id));
    },
  });
  const isOpen = quiz.open_attempt_id !== null;
  if (training.stage !== 'published' || (!isOpen && !quiz.can_start)) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        pending={start.pending}
        disabled={start.pending}
        onClick={() => {
          start.execute(undefined);
        }}
      >
        {isOpen ? 'Seguir respondiendo' : 'Responder cuestionario'}
      </Button>
      {start.error === null ? null : <FormError error={start.error} />}
      {start.dialog}
    </div>
  );
}

function attemptRow(trainingId: string, attempt: OwnTrainingQuiz['attempts'][number]): HrRow {
  const { id, number, score, passed, submitted_at: at } = attempt;
  const name = `Intento ${String(number)}`;
  return {
    title: name,
    detail: formatDateTime(at),
    status: (
      <Badge tone={passed ? 'success' : 'warning'}>
        {`${String(score)} %, ${passed ? 'aprobado' : 'no aprobado'}`}
      </Badge>
    ),
    content: (
      <RowActions>
        <Button asChild size="sm" variant="outline">
          <Link href={attemptPath(trainingId, id)} aria-label={`Ver respuestas: ${name}`}>
            <ActionIcon label="Ver respuestas" />
            Ver respuestas
          </Link>
        </Button>
      </RowActions>
    ),
  };
}

export function MyQuizBlock({ training, quiz }: QuizProps): JSX.Element {
  const { rules, attempts_left: left } = quiz;
  const { time_limit_minutes: minutes } = rules;
  return (
    <HrBlock id="cuestionario" title="Cuestionario">
      <FactList
        facts={[
          { label: 'Preguntas', value: String(quiz.questions) },
          { label: 'Se aprueba con', value: `${String(rules.pass_score)} %` },
          { label: 'Intentos que le quedan', value: left === null ? 'Sin límite' : String(left) },
          {
            label: 'Tiempo para responder',
            value: minutes === null ? 'Sin límite' : minutesText(minutes),
          },
        ]}
      />
      <HrRows
        label="Sus intentos"
        items={quiz.attempts}
        empty="Todavía no lo ha respondido."
        keyOf={({ id }) => id}
        rowOf={(attempt) => attemptRow(training.id, attempt)}
      />
    </HrBlock>
  );
}
