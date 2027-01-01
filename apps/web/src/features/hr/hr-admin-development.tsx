'use client';

import {
  PERFORMANCE_REVIEW_STATUS,
  TRAINING_KINDS,
  TRAINING_STATUS,
  cancelTrainingSchema,
  hrCreatedResponseSchema,
  performanceReviewListResponseSchema,
  recordAttendanceSchema,
  saveTrainingSchema,
  trainingListResponseSchema,
  type PerformanceReview,
  type Training,
} from '@arza/contracts';
import { Badge, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { SupportButton } from '../files/support-button';
import { usePermissions } from '../session/permissions';
import { HrBlock, HrRows, RowActions, type HrRow, REVIEW_TONE } from './hr-block';
import { HrDialogForm, optionsOf, orNull } from './hr-dialog';
import type { HrField } from './hr-form';
import { useHrQuery } from './hr-queries';
import { NewReview, ScoreReview } from './review-forms';

// Desempeño, formación y bienestar para Talento humano (B36, decisión 7).

function trainingFields(): HrField[] {
  return [
    { key: 'title', label: 'Título' },
    { key: 'kind', label: 'Clase', options: optionsOf(TRAINING_KINDS) },
    { key: 'scheduled_on', label: 'Fecha', type: 'date', value: bogotaToday() },
    { key: 'hours', label: 'Duración en horas', type: 'number', value: '1' },
    { key: 'facilitator', label: 'Facilitador (opcional)' },
    {
      key: 'audience',
      label: 'Participantes',
      value: ALL,
      options: [
        { value: ALL, label: 'Todos los colaboradores activos' },
        { value: ONE, label: 'Una persona' },
      ],
    },
    {
      key: 'employee_ids',
      label: 'Colaborador',
      type: 'employee',
      showWhen: { key: 'audience', value: ONE },
    },
    { key: 'description', label: 'Descripción (opcional)' },
  ];
}

const ALL = 'todos';
const ONE = 'una';

function trainingBody(values: Record<string, string>) {
  const chosen = values['employee_ids'] ?? '';
  return {
    title: values['title'],
    kind: values['kind'],
    scheduled_on: values['scheduled_on'],
    hours: Number(values['hours']),
    facilitator: orNull(values['facilitator']),
    description: orNull(values['description']),
    all_active: values['audience'] === ALL,
    employee_ids: chosen === '' ? [] : [chosen],
  };
}

function NewTraining(): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label="Programar formación"
      title="Programar una formación o actividad de bienestar"
      description="Convoque a una persona o a todos los colaboradores activos."
      fields={trainingFields()}
      schema={saveTrainingSchema}
      prepare={trainingBody}
      run={(body, csrfToken, key) =>
        api.post('/v1/hr/trainings', {
          body,
          csrfToken,
          schema: hrCreatedResponseSchema,
          idempotencyKey: key,
        })
      }
      submitLabel="Programar"
    />
  );
}

/** Lo que hace falta para registrar la asistencia; también sirve para la cartelera (B53). */
type Attendable = Pick<
  Training,
  'id' | 'title' | 'status' | 'scheduled_on' | 'attendees' | 'version'
>;

function attendanceFields(training: Attendable): HrField[] {
  return training.attendees.flatMap((attendee) => [
    {
      key: `att_${attendee.employee.id}`,
      label: `${attendee.employee.name}: ¿asistió?`,
      options: [
        { value: 'si', label: 'Sí' },
        { value: 'no', label: 'No' },
      ],
    },
    {
      key: `eval_${attendee.employee.id}`,
      label: `${attendee.employee.name}: calificación de 1 a 5 (opcional)`,
      type: 'number' as const,
    },
  ]);
}

function attendanceBody(training: Attendable, values: Record<string, string>) {
  return {
    attendance: training.attendees.map(({ employee }) => {
      const attended = values[`att_${employee.id}`] === 'si';
      const score = values[`eval_${employee.id}`] ?? '';
      return {
        employee_id: employee.id,
        attended,
        evaluation: attended && score !== '' ? Number(score) : null,
      };
    }),
  };
}

interface TrainingActionsProps {
  readonly training: Attendable;
  /** Cómo se llama lo que se cancela. */
  readonly noun?: string;
}

/** Envía una acción sobre la formación con la versión que se vio. */
function useTrainingAction({ id, version }: Attendable) {
  const api = useApiClient();
  return (action: string, body: object, csrfToken: string) =>
    api.post(`/v1/hr/trainings/${id}/actions/${action}`, { body, csrfToken, version });
}

export function TrainingActions(props: TrainingActionsProps): JSX.Element | null {
  const { training, noun } = props;
  const post = useTrainingAction(training);
  if (training.status !== 'scheduled') return null;
  return (
    <>
      <HrDialogForm
        allowed={training.attendees.length > 0 && training.scheduled_on <= bogotaToday()}
        label="Registrar asistencia"
        title={`Asistencia a ${training.title}`}
        description="Indique si cada persona asistió y, si asistió, su calificación."
        fields={attendanceFields(training)}
        attachment={{
          key: 'evidence_file_id',
          label: 'Lista de asistencia firmada (opcional): PDF o imagen',
        }}
        schema={recordAttendanceSchema}
        prepare={(values) => attendanceBody(training, values)}
        run={(body, csrfToken) => post('attendance', body, csrfToken)}
        submitLabel="Guardar asistencia"
      />
      <HrDialogForm
        allowed
        variant="outline"
        label={noun === undefined ? 'Cancelar' : `Cancelar ${noun}`}
        title={`Cancelar ${training.title}`}
        description="Indique el motivo."
        fields={[{ key: 'reason', label: 'Motivo' }]}
        schema={cancelTrainingSchema}
        run={(body, csrfToken) => post('cancel', body, csrfToken)}
        submitLabel={`Cancelar ${noun ?? 'formación'}`}
      />
    </>
  );
}

const TRAINING_TONE = { scheduled: 'info', held: 'success', cancelled: 'neutral' } as const;

function trainingRow(training: Training): HrRow {
  const plain = training.evidence_file_id === null && training.status !== 'scheduled';
  return {
    code: training.code,
    title: training.title,
    detail: `${TRAINING_KINDS[training.kind]} · ${formatDate(training.scheduled_on)} · ${String(training.attendees.length)} convocados`,
    status: <Badge tone={TRAINING_TONE[training.status]}>{TRAINING_STATUS[training.status]}</Badge>,
    mark: training.status,
    content: plain ? null : (
      <RowActions>
        {training.evidence_file_id === null ? null : (
          <SupportButton
            path={`/v1/hr/trainings/${training.id}/evidence`}
            label="Abrir evidencia"
            context={training.title}
          />
        )}
        <TrainingActions training={training} />
      </RowActions>
    ),
  };
}

function Trainings(): JSX.Element {
  const query = useHrQuery('/v1/hr/trainings', trainingListResponseSchema);
  return (
    <HrBlock id="formacion" title="Formación y bienestar" action={<NewTraining />}>
      <QueryState query={query} loadingLabel="Cargando formación">
        {({ data }) => (
          <HrRows
            label="Formación y bienestar"
            items={data}
            empty="No hay formaciones programadas."
            keyOf={(training) => training.id}
            rowOf={trainingRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function reviewRow(review: PerformanceReview): HrRow {
  const score = review.score === null ? '' : ` · ${review.score.replace('.', ',')} de 5`;
  return {
    title: review.employee.name,
    detail: `Periodo ${review.period}${score}`,
    status: (
      <Badge tone={REVIEW_TONE[review.status]}>{PERFORMANCE_REVIEW_STATUS[review.status]}</Badge>
    ),
    mark: review.status,
    content: review.can_score ? (
      <RowActions>
        <ScoreReview review={review} />
      </RowActions>
    ) : null,
  };
}

function Reviews(): JSX.Element {
  const query = useHrQuery('/v1/hr/performance-reviews', performanceReviewListResponseSchema);
  return (
    <HrBlock id="desempeno" title="Evaluaciones de desempeño" action={<NewReview />}>
      <QueryState query={query} loadingLabel="Cargando evaluaciones">
        {({ data }) => (
          <HrRows
            label="Evaluaciones de desempeño"
            items={data}
            empty="No hay evaluaciones registradas."
            keyOf={(review) => review.id}
            rowOf={reviewRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

export function DevelopmentAdmin(): JSX.Element {
  const { can } = usePermissions();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Desempeño y formación" />
      {can('hr.performance.manage') ? <Reviews /> : null}
      {can('hr.training.manage') ? <Trainings /> : null}
    </div>
  );
}
