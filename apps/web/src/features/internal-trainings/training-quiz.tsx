'use client';

import {
  MIN_TRAINING_QUESTIONS,
  TRAINING_QUESTION_KINDS,
  trainingQuestionListResponseSchema,
  type InternalTrainingDetail,
  type SaveTrainingQuestion,
  type TrainingQuestion,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { AddQuestion, EditQuestion } from './question-form';
import { TRAININGS } from './training-access';
import { pointsText } from './training-parts';
import { QuizRulesBlock } from './training-quiz-rules';

// Cuestionario para quien carga la capacitación (B53): sus preguntas, el orden y las reglas. Solo
// cambia mientras es borrador; publicado, se consulta con sus respuestas.

interface TrainingProps {
  readonly training: InternalTrainingDetail;
}

interface RowProps extends TrainingProps {
  readonly question: TrainingQuestion;
  readonly all: readonly TrainingQuestion[];
}

/** Cada respuesta con su marca: la correcta siempre se dice con texto. */
function answersOf(content: SaveTrainingQuestion): { text: string; correct: boolean }[] {
  switch (content.kind) {
    case 'true_false':
      return [
        { text: 'Verdadero', correct: content.correct },
        { text: 'Falso', correct: !content.correct },
      ];
    case 'match':
      return content.pairs.map(({ item, match }) => ({
        text: `${item} → ${match}`,
        correct: false,
      }));
    case 'order':
      return content.steps.map((text, index) => ({
        text: `${String(index + 1)}. ${text}`,
        correct: false,
      }));
    default: {
      const correct = [content.correct].flat();
      return content.options.map((text, index) => ({ text, correct: correct.includes(index) }));
    }
  }
}

function Answers({ content }: { readonly content: SaveTrainingQuestion }): JSX.Element {
  return (
    <>
      <ul aria-label="Respuestas" className="flex flex-col gap-2">
        {answersOf(content).map(({ text, correct }) => (
          <li key={text} className="flex flex-wrap items-center gap-2 wrap-anywhere">
            {text}
            {correct ? <Badge tone="success">Correcta</Badge> : null}
          </li>
        ))}
      </ul>
      {content.explanation === null ? null : <HrNote>Explicación: {content.explanation}</HrNote>}
    </>
  );
}

/** El mismo orden con la pregunta corrida un puesto. */
function moved(all: readonly TrainingQuestion[], id: string, by: 1 | -1): string[] {
  const ids = all.map((one) => one.id);
  const from = ids.indexOf(id);
  ids.splice(from, 1);
  ids.splice(from + by, 0, id);
  return ids;
}

function Move(props: RowProps & { readonly by: 1 | -1 }): JSX.Element | null {
  const api = useApiClient();
  const { training, question, all, by } = props;
  const target = all.findIndex(({ id }) => id === question.id) + by;
  if (target < 0 || target >= all.length) return null;
  const label = by === 1 ? 'Bajar' : 'Subir';
  return (
    <HrActionButton
      key={question.position}
      label={label}
      pendingLabel="Moviendo…"
      ariaLabel={`${label} la pregunta ${String(question.position)}`}
      run={(csrfToken) =>
        api.put(`${TRAININGS}/${training.id}/questions/order`, {
          body: { question_ids: moved(all, question.id, by) },
          csrfToken,
          version: training.version,
        })
      }
    />
  );
}

function Remove({ training, question }: RowProps): JSX.Element {
  const api = useApiClient();
  const name = `la pregunta ${String(question.position)}`;
  return (
    <HrActionButton
      label="Quitar"
      pendingLabel="Quitando…"
      ariaLabel={`Quitar ${name}`}
      run={(csrfToken) =>
        api.delete(`${TRAININGS}/${training.id}/questions/${question.id}`, {
          csrfToken,
          version: training.version,
        })
      }
      confirm={{
        title: `Quitar ${name}`,
        description: question.content.prompt,
        confirmLabel: 'Sí, quitar',
      }}
    />
  );
}

function questionRow(props: RowProps & { readonly editable: boolean }): HrRow {
  const { question, editable, training } = props;
  const { content, position } = question;
  return {
    code: String(position),
    title: content.prompt,
    detail: `${TRAINING_QUESTION_KINDS[content.kind]} · ${pointsText(content.points)}`,
    content: (
      <>
        <Answers content={content} />
        {editable ? (
          <RowActions>
            <EditQuestion training={training} question={question} />
            <Move {...props} by={-1} />
            <Move {...props} by={1} />
            <Remove {...props} />
          </RowActions>
        ) : null}
      </>
    ),
  };
}

function countText({ stage, questions }: InternalTrainingDetail): string {
  if (stage !== 'draft') {
    return `Tiene ${String(questions)} preguntas. Una vez publicado, no cambia.`;
  }
  return questions < MIN_TRAINING_QUESTIONS
    ? `Lleva ${String(questions)} de ${String(MIN_TRAINING_QUESTIONS)} preguntas, el mínimo para publicar.`
    : `Lleva ${String(questions)} preguntas. Ya cumple el mínimo para publicar.`;
}

export function TrainingQuiz({ training }: TrainingProps): JSX.Element {
  const { id, stage, is_owner: isOwner, materials, questions } = training;
  const editable = stage === 'draft' && isOwner;
  const query = useHrQuery(`${TRAININGS}/${id}/questions`, trainingQuestionListResponseSchema);
  const isNext = materials.length > 0 && questions < MIN_TRAINING_QUESTIONS;
  return (
    <>
      <HrBlock
        id="cuestionario"
        title="Cuestionario"
        action={editable ? <AddQuestion training={training} first={isNext} /> : null}
      >
        <p>{countText(training)}</p>
        <QueryState query={query} loadingLabel="Cargando las preguntas">
          {({ data }) => (
            <HrRows
              label="Preguntas"
              items={data}
              empty="Aún no hay preguntas."
              keyOf={(question) => question.id}
              rowOf={(question) => questionRow({ training, question, all: data, editable })}
            />
          )}
        </QueryState>
      </HrBlock>
      <QuizRulesBlock training={training} editable={editable} />
    </>
  );
}
