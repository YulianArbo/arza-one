'use client';

import {
  APPEAL_STATUS,
  DISCIPLINARY_DECISIONS,
  REVIEW_OUTCOMES,
  type DisciplinaryCase,
} from '@arza/contracts';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';

// La impugnación de un caso y su respuesta, como la ven Talento humano y la Dirección (B51, E6.2,
// decisión 55).

export function AppealView({ detail }: { readonly detail: DisciplinaryCase }): JSX.Element | null {
  if (detail.appeal_status === 'none' || detail.appealed_on === null) return null;
  const appealed =
    detail.appealed_decision === null ? '' : DISCIPLINARY_DECISIONS[detail.appealed_decision];
  const days =
    detail.appealed_suspension_days === null
      ? ''
      : ` (${String(detail.appealed_suspension_days)} días)`;
  return (
    <div className="flex flex-col gap-1 border-l-2 pl-3">
      <strong>
        {APPEAL_STATUS[detail.appeal_status]} · impugnada el {formatDate(detail.appealed_on)}:{' '}
        {appealed}
        {days}
      </strong>
      <span>Argumentos: {detail.appeal}</span>
      {detail.review_outcome === null || detail.reviewed_on === null ? null : (
        <span>
          Respuesta del {formatDate(detail.reviewed_on)}: {REVIEW_OUTCOMES[detail.review_outcome]}.{' '}
          {detail.review_reasoning}
        </span>
      )}
    </div>
  );
}
