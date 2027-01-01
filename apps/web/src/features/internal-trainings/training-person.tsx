'use client';

import {
  personAttemptsResponseSchema,
  type InternalTrainingDetail,
  type PersonAttempts,
} from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrNote, RowActions } from '../hr/hr-block';
import { HrActionButton } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { AttemptFacts, AttemptReview } from './attempt-review';
import { TRAININGS } from './training-access';

// Lo que hizo una persona con el cuestionario (B53), para quien cargó la capacitación y Talento
// Humano: sus intentos y, si los agotó, habilitarle otro.

interface PersonProps {
  readonly training: InternalTrainingDetail;
  readonly person: InternalTrainingDetail['people'][number];
}

function Attempt({ attempt }: { readonly attempt: PersonAttempts[number] }): JSX.Element {
  const title = `Intento ${String(attempt.number)}`;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="text-base font-semibold">{title}</h3>
      <AttemptFacts result={attempt} />
      <AttemptReview result={attempt} />
    </section>
  );
}

function GrantAttempt({ training, person }: PersonProps): JSX.Element | null {
  const api = useApiClient();
  const { id, name } = person.employee;
  if (!training.is_owner || !person.can_grant_attempt) return null;
  return (
    <HrActionButton
      variant="primary"
      label="Habilitar otro intento"
      pendingLabel="Habilitando…"
      ariaLabel={`Habilitar otro intento a ${name}`}
      run={(csrfToken) =>
        api.post(`${TRAININGS}/${training.id}/actions/grant-attempt`, {
          body: { employee_id: id },
          csrfToken,
          version: training.version,
        })
      }
    />
  );
}

export function PersonDetail({ training, person }: PersonProps): JSX.Element {
  const query = useHrQuery(
    `${TRAININGS}/${training.id}/people/${person.employee.id}/attempts`,
    personAttemptsResponseSchema,
    person.attempts > 0,
  );
  return (
    <>
      {person.can_grant_attempt ? <HrNote>Usó todos los intentos y no ha aprobado.</HrNote> : null}
      <RowActions>
        <GrantAttempt training={training} person={person} />
      </RowActions>
      <QueryState query={query} loadingLabel="Cargando sus intentos">
        {({ data }) => (
          <div className="flex flex-col gap-8">
            {data.map((attempt) => (
              <Attempt key={attempt.id} attempt={attempt} />
            ))}
          </div>
        )}
      </QueryState>
    </>
  );
}
