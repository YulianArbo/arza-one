'use client';

import { internalTrainingListResponseSchema } from '@arza/contracts';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions } from '../hr/hr-block';
import { useHrQuery } from '../hr/hr-queries';
import { TRAININGS } from './training-access';
import { CloseTraining, TrainingFigures } from './training-follow-up';
import { ReportLink } from './training-links';
import { managedRow, OpenTraining } from './training-loads';

/** Pestaña de Talento Humano (B53): todas las publicadas, con quién las cargó; puede cerrarlas. */
export function TrainingsAdmin(): JSX.Element {
  const query = useHrQuery(TRAININGS, internalTrainingListResponseSchema);
  return (
    <HrBlock id="capacitaciones" title="Capacitaciones internas">
      <HrNote>
        Las cargan los jefes y las áreas. Ciérrelas usted si quien la cargó se retiró o cambió de
        cargo.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando las capacitaciones">
        {({ data }) => (
          <HrRows
            label="Capacitaciones internas"
            items={data.filter(({ stage }) => stage !== 'draft')}
            empty="Aún no hay capacitaciones publicadas."
            keyOf={({ id }) => id}
            rowOf={(training) =>
              managedRow(
                training,
                <>
                  <TrainingFigures training={training} />
                  <RowActions>
                    <OpenTraining training={training} label="Abrir seguimiento" />
                    <ReportLink training={training} />
                    <CloseTraining training={training} />
                  </RowActions>
                </>,
              )
            }
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
