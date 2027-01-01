'use client';

import type { AnswerReview, AttemptResult } from '@arza/contracts';
import { Badge, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { HrNote } from '../hr/hr-block';
import { pointsText } from './training-parts';

// Un intento ya enviado (B53), igual para quien lo respondió y para quien cargó la capacitación.

/** Una respuesta puede tener varias partes, como las parejas: cada una en su línea. */
function Lines({ label, lines }: { readonly label: string; readonly lines: readonly string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[0.8125rem] text-muted-foreground">{label}</span>
      <ul className="font-medium">
        {(lines.length === 0 ? ['Sin responder'] : lines).map((line) => (
          <li key={line} className="wrap-anywhere">
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Mark({ review }: { readonly review: AnswerReview }): JSX.Element {
  const { is_correct: isCorrect, points } = review;
  if (isCorrect === null) return <Badge>{pointsText(points)}</Badge>;
  return (
    <Badge tone={isCorrect ? 'success' : 'destructive'}>
      {isCorrect ? `Correcta, ${pointsText(points)}` : 'Incorrecta'}
    </Badge>
  );
}

function ReviewItem(props: { readonly review: AnswerReview; readonly number: number }) {
  const { review, number } = props;
  const { prompt, answer, correct, is_correct: isCorrect, explanation } = review;
  return (
    <li className="flex flex-col gap-3 border-b py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 font-semibold wrap-anywhere">
          {number}. {prompt}
        </p>
        <Mark review={review} />
      </div>
      <Lines label="Respondió" lines={answer} />
      {correct === null || isCorrect === true ? null : (
        <Lines label="Respuesta correcta" lines={correct} />
      )}
      {explanation === null ? null : <HrNote>{explanation}</HrNote>}
    </li>
  );
}

export function AttemptFacts({ result }: { readonly result: AttemptResult }): JSX.Element {
  return (
    <FactList
      facts={[
        { label: 'Nota', value: `${String(result.score)} %` },
        {
          label: 'Puntos',
          value: `${String(result.earned_points)} de ${String(result.total_points)}`,
        },
        { label: 'Resultado', value: result.passed ? 'Aprobado' : 'No aprobado' },
        { label: 'Enviado', value: formatDateTime(result.submitted_at) },
      ]}
    />
  );
}

export function AttemptReview({ result }: { readonly result: AttemptResult }): JSX.Element {
  return (
    <ol aria-label="Respuestas" className="flex flex-col">
      {result.review.map((review, index) => (
        <ReviewItem key={review.question_id} review={review} number={index + 1} />
      ))}
    </ol>
  );
}
