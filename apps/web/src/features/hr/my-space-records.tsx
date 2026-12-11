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
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { taskSupport } from './employee-checklists';
import { HrDialogForm, HrList, HrSection, orNull } from './hr-dialog';
import { useHrQuery } from './hr-queries';

// «Mi espacio» (B36): novedades de nómina, evaluaciones, formación y las tareas de inducción o
// retiro a cargo de la persona. Las citaciones disciplinarias están en my-discipline.tsx.

export function MyNovelties(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/novelties', noveltyListResponseSchema);
  return (
    <HrSection id="mis-novedades" title="Mis novedades de nómina">
      <QueryState query={query} loadingLabel="Cargando novedades">
        {({ data }) => (
          <HrList
            items={data}
            empty="No tiene novedades registradas."
            keyOf={(item) => item.id}
            render={(item) => (
              <>
                <span>
                  <strong>{item.concept_label}</strong> · mes {item.period}
                </span>
                <span>
                  {item.quantity.replace('.', ',')} {NOVELTY_UNITS[item.unit].toLowerCase()}
                </span>
              </>
            )}
          />
        )}
      </QueryState>
    </HrSection>
  );
}

function ReviewRow({ review }: { readonly review: PerformanceReview }): JSX.Element {
  const api = useApiClient();
  return (
    <>
      <span>
        <strong>Periodo {review.period}</strong> · {PERFORMANCE_REVIEW_STATUS[review.status]}
        {review.score === null ? null : ` · ${review.score.replace('.', ',')} de 5`}
      </span>
      {review.reviewer_comment === null ? null : <span>{review.reviewer_comment}</span>}
      <HrDialogForm
        allowed={review.can_agree}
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
    </>
  );
}

export function MyReviews(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/performance-reviews', performanceReviewListResponseSchema);
  return (
    <HrSection id="mis-evaluaciones" title="Mis evaluaciones de desempeño">
      <QueryState query={query} loadingLabel="Cargando evaluaciones">
        {({ data }) => (
          <HrList
            items={data}
            empty="Aún no tiene evaluaciones."
            keyOf={(review) => review.id}
            render={(review) => <ReviewRow review={review} />}
          />
        )}
      </QueryState>
    </HrSection>
  );
}

export function MyTrainings(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/trainings', trainingListResponseSchema);
  return (
    <HrSection id="mi-formacion" title="Mi formación y bienestar">
      <QueryState query={query} loadingLabel="Cargando formación">
        {({ data }) => (
          <HrList
            items={data}
            empty="No tiene formaciones programadas."
            keyOf={(training) => training.id}
            render={(training) => (
              <>
                <span>
                  <strong>{training.title}</strong> · {TRAINING_KINDS[training.kind]}
                </span>
                <span>
                  {formatDate(training.scheduled_on)} · {String(training.hours)} h
                  {training.attendees[0]?.attended === true ? ' · Asistió' : null}
                </span>
              </>
            )}
          />
        )}
      </QueryState>
    </HrSection>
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

function TaskRow({ task }: { readonly task: MyTask }): JSX.Element {
  return (
    <>
      <span>
        <strong>{task.title}</strong> · {task.employee.name}
      </span>
      <span>{task.due_on === null ? null : `Fecha: ${formatDate(task.due_on)}`}</span>
      {task.kind === 'onboarding' ? (
        <CompleteOnboarding task={task} />
      ) : (
        <CompleteOffboarding task={task} />
      )}
    </>
  );
}

export function MyTasks(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/tasks', myTaskListResponseSchema);
  return (
    <HrSection id="tareas-a-mi-cargo" title="Tareas de inducción y retiro a mi cargo">
      <QueryState query={query} loadingLabel="Cargando tareas">
        {({ data }) => (
          <HrList
            items={data}
            empty="No tiene tareas pendientes."
            keyOf={(task) => `${task.id}-${task.item ?? ''}`}
            render={(task) => <TaskRow task={task} />}
          />
        )}
      </QueryState>
    </HrSection>
  );
}
