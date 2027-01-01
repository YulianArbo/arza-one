'use client';

import {
  NOVELTY_UNITS,
  PERFORMANCE_REVIEW_STATUS,
  TRAINING_KINDS,
  agreeReviewSchema,
  completeMyTaskSchema,
  completeOffboardingItemSchema,
  myTaskListResponseSchema,
  noveltyListResponseSchema,
  performanceReviewListResponseSchema,
  trainingListResponseSchema,
  type MyTask,
  type PerformanceReview,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { OwnTrainingLinks } from '../internal-trainings/training-links';
import { taskSupport } from './employee-checklists';
import { HrBlock, HrRows, REVIEW_TONE, RowActions, type HrRow } from './hr-block';
import { HrDialogForm, orNull } from './hr-dialog';
import { useHrQuery } from './hr-queries';

// «Mi espacio» (B36): novedades de nómina, evaluaciones, formación y las tareas de inducción o
// retiro a cargo de la persona. Las citaciones disciplinarias están en my-discipline.tsx.

export function MyNovelties(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/novelties', noveltyListResponseSchema);
  return (
    <HrBlock id="mis-novedades" title="Mis novedades de nómina">
      <QueryState query={query} loadingLabel="Cargando novedades">
        {({ data }) => (
          <HrRows
            label="Mis novedades de nómina"
            items={data}
            empty="No tiene novedades registradas."
            keyOf={(item) => item.id}
            rowOf={(item) => ({
              title: item.concept_label,
              detail: `Mes ${item.period} · ${item.quantity.replace('.', ',')} ${NOVELTY_UNITS[item.unit].toLowerCase()}`,
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function AgreeReview({ review }: { readonly review: PerformanceReview }): JSX.Element | null {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Aceptar evaluación"
      title="Aceptar la evaluación"
      description="Puede dejar un comentario. Una vez aceptada, la evaluación no cambia."
      fields={[{ key: 'comment', label: 'Comentario (opcional)' }]}
      schema={agreeReviewSchema}
      prepare={(values) => ({ comment: orNull(values['comment']) })}
      run={(body, csrfToken) =>
        api.post(`/v1/hr/performance-reviews/${review.id}/actions/agree`, {
          body,
          csrfToken,
          version: review.version,
        })
      }
      submitLabel="Aceptar"
    />
  );
}

function reviewRow(review: PerformanceReview): HrRow {
  const score = review.score === null ? null : `${review.score.replace('.', ',')} de 5`;
  return {
    title: `Periodo ${review.period}`,
    detail: [score, review.reviewer_comment].filter((text) => text !== null).join(' · '),
    status: (
      <Badge tone={REVIEW_TONE[review.status]}>{PERFORMANCE_REVIEW_STATUS[review.status]}</Badge>
    ),
    mark: review.status,
    content: review.can_agree ? (
      <RowActions>
        <AgreeReview review={review} />
      </RowActions>
    ) : null,
  };
}

export function MyReviews(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/performance-reviews', performanceReviewListResponseSchema);
  return (
    <HrBlock id="mis-evaluaciones" title="Mis evaluaciones de desempeño">
      <QueryState query={query} loadingLabel="Cargando evaluaciones">
        {({ data }) => (
          <HrRows
            label="Mis evaluaciones de desempeño"
            items={data}
            empty="Aún no tiene evaluaciones."
            keyOf={(review) => review.id}
            rowOf={reviewRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

export function MyTrainings(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/trainings', trainingListResponseSchema);
  return (
    <HrBlock id="mi-formacion" title="Mi formación y bienestar" action={<OwnTrainingLinks />}>
      <QueryState query={query} loadingLabel="Cargando formación">
        {({ data }) => (
          <HrRows
            label="Mi formación y bienestar"
            items={data}
            empty="No tiene formaciones programadas."
            keyOf={(training) => training.id}
            rowOf={(training) => ({
              title: training.title,
              detail: `${TRAINING_KINDS[training.kind]} · ${formatDate(training.scheduled_on)} · ${String(training.hours)} h`,
              status:
                training.attendees[0]?.attended === true ? (
                  <Badge tone="success">Asistió</Badge>
                ) : null,
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

/** Las citaciones se leen con POST: cada consulta queda en la auditoría. */
function taskPath(task: MyTask): string {
  return task.kind === 'onboarding'
    ? `/v1/hr/me/tasks/onboarding/${task.id}/actions/complete`
    : `/v1/hr/offboardings/${task.id}/items/${task.item ?? ''}/actions/complete`;
}

const TASK_FIELDS = [
  { key: 'done_on', label: 'Fecha de realización', type: 'date' as const },
  { key: 'note', label: 'Observación (opcional)' },
];

/** Inducción: con su soporte, obligatorio en las inducciones (B51, decisión 61). */
function CompleteOnboarding({ task }: { readonly task: MyTask }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Marcar hecha"
      title="Marcar la tarea como hecha"
      description={task.title}
      fields={TASK_FIELDS.map((field) =>
        field.key === 'done_on' ? { ...field, value: bogotaToday() } : field,
      )}
      attachment={{ ...taskSupport(task.support_required), uploadPath: '/v1/hr/me/file/uploads' }}
      schema={completeMyTaskSchema}
      prepare={(values) => ({ ...values, note: orNull(values['note']) })}
      run={(body, csrfToken) =>
        api.post(taskPath(task), { body, csrfToken, version: task.version })
      }
      submitLabel="Guardar"
    />
  );
}

function CompleteOffboarding({ task }: { readonly task: MyTask }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Marcar hecha"
      title="Marcar la tarea como hecha"
      description={task.title}
      fields={TASK_FIELDS.map((field) =>
        field.key === 'done_on' ? { ...field, value: bogotaToday() } : field,
      )}
      schema={completeOffboardingItemSchema}
      prepare={(values) => ({ ...values, note: orNull(values['note']) })}
      run={(body, csrfToken) =>
        api.post(taskPath(task), { body, csrfToken, version: task.version })
      }
      submitLabel="Guardar"
    />
  );
}

function taskRow(task: MyTask): HrRow {
  const due = task.due_on === null ? '' : ` · Fecha: ${formatDate(task.due_on)}`;
  return {
    title: task.title,
    detail: `${task.employee.name}${due}`,
    content: (
      <RowActions>
        {task.kind === 'onboarding' ? (
          <CompleteOnboarding task={task} />
        ) : (
          <CompleteOffboarding task={task} />
        )}
      </RowActions>
    ),
  };
}

export function MyTasks(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/tasks', myTaskListResponseSchema);
  return (
    <HrBlock id="tareas-a-mi-cargo" title="Tareas de inducción y retiro a mi cargo">
      <QueryState query={query} loadingLabel="Cargando tareas">
        {({ data }) => (
          <HrRows
            label="Tareas de inducción y retiro a mi cargo"
            items={data}
            empty="No tiene tareas pendientes."
            keyOf={(task) => `${task.id}-${task.item ?? ''}`}
            rowOf={taskRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
