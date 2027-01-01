'use client';

import {
  LEAVE_STATUS,
  OVERTIME_KINDS,
  OVERTIME_STATUS,
  PERFORMANCE_REVIEW_STATUS,
  decideLeaveSchema,
  leaveRequestListResponseSchema,
  overtimeListResponseSchema,
  performanceReviewListResponseSchema,
  rejectLeaveSchema,
  teamResponseSchema,
  type LeaveRequest,
  type Overtime,
  type PerformanceReview,
} from '@arza/contracts';
import { Badge, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { LoadTrainingsLink } from '../internal-trainings/training-links';
import {
  HrBlock,
  HrRows,
  LEAVE_TONE,
  OVERTIME_TONE,
  REVIEW_TONE,
  RowActions,
  type HrRow,
} from './hr-block';
import { HrDialogForm, orNull } from './hr-dialog';
import { useHrQuery } from './hr-queries';
import { NewReview, ScoreReview } from './review-forms';

// «Mi equipo» (B36, decisión 2): el jefe inmediato aprueba o rechaza las ausencias y autoriza las
// horas extras de su equipo directo, y fija y califica sus evaluaciones de desempeño.

/** Aprobar (con nota opcional) o rechazar (con motivo) una solicitud. */
function Decision(props: {
  readonly what: string;
  readonly path: string;
  readonly version: number;
  readonly approveLabel: string;
}): JSX.Element {
  const api = useApiClient();
  const post = (action: string, body: object, csrfToken: string) =>
    api.post(`${props.path}/actions/${action}`, { body, csrfToken, version: props.version });
  return (
    <RowActions>
      <HrDialogForm
        allowed
        label={props.approveLabel}
        title={`${props.approveLabel}: ${props.what}`}
        description="Puede dejar una nota para el colaborador."
        fields={[{ key: 'note', label: 'Nota (opcional)' }]}
        schema={decideLeaveSchema}
        prepare={(values) => ({ note: orNull(values['note']) })}
        run={(body, csrfToken) =>
          post(props.path.includes('overtime') ? 'authorize' : 'approve', body, csrfToken)
        }
        submitLabel={props.approveLabel}
      />
      <HrDialogForm
        allowed
        variant="outline"
        label="Rechazar"
        title={`Rechazar: ${props.what}`}
        description="El colaborador verá el motivo."
        fields={[{ key: 'note', label: 'Motivo' }]}
        schema={rejectLeaveSchema}
        run={(body, csrfToken) => post('reject', body, csrfToken)}
        submitLabel="Rechazar"
      />
    </RowActions>
  );
}

function leaveRow(leave: LeaveRequest): HrRow {
  return {
    title: leave.employee.name,
    detail: `${leave.type_label} · ${formatDate(leave.starts_on)} a ${formatDate(leave.ends_on)} (${String(leave.days)} días)`,
    status: <Badge tone={LEAVE_TONE[leave.status]}>{LEAVE_STATUS[leave.status]}</Badge>,
    mark: leave.status,
    content: leave.can_decide ? (
      <Decision
        what={`${leave.type_label} de ${leave.employee.name}`}
        path={`/v1/hr/leave-requests/${leave.id}`}
        version={leave.version}
        approveLabel="Aprobar"
      />
    ) : null,
  };
}

function overtimeRow(item: Overtime): HrRow {
  return {
    title: item.employee.name,
    detail: `${formatDate(item.work_date)} · ${OVERTIME_KINDS[item.kind]} · ${String(item.hours)} h · ${item.reason}`,
    status: <Badge tone={OVERTIME_TONE[item.status]}>{OVERTIME_STATUS[item.status]}</Badge>,
    mark: item.status,
    content: item.can_decide ? (
      <Decision
        what={`horas extras de ${item.employee.name}`}
        path={`/v1/hr/overtime/${item.id}`}
        version={item.version}
        approveLabel="Autorizar"
      />
    ) : null,
  };
}

function reviewRow(review: PerformanceReview): HrRow {
  return {
    title: review.employee.name,
    detail: `Periodo ${review.period}`,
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

function TeamMembers(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/team', teamResponseSchema);
  const employees = (query.data?.data ?? []).map(({ employee_id, name }) => ({
    id: employee_id,
    name,
  }));
  return (
    <HrBlock
      id="equipo"
      title="Mi equipo directo"
      action={query.data === undefined ? null : <NewReview employees={employees} />}
    >
      <QueryState query={query} loadingLabel="Cargando su equipo">
        {({ data }) => (
          <HrRows
            label="Mi equipo directo"
            items={data}
            empty="No tiene personas a cargo en el organigrama."
            keyOf={(member) => member.employee_id}
            rowOf={(member) => ({
              title: member.name,
              detail: `${member.position.name} · ${member.vacation_available.replace('.', ',')} días de vacaciones disponibles`,
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function TeamLeaves(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/team/leave-requests', leaveRequestListResponseSchema);
  return (
    <HrBlock id="ausencias-equipo" title="Ausencias por decidir">
      <QueryState query={query} loadingLabel="Cargando ausencias">
        {({ data }) => (
          <HrRows
            label="Ausencias por decidir"
            items={data}
            empty="No hay solicitudes de su equipo."
            keyOf={(item) => item.id}
            rowOf={leaveRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function TeamOvertime(): JSX.Element {
  const query = useHrQuery('/v1/hr/me/team/overtime', overtimeListResponseSchema);
  return (
    <HrBlock id="horas-equipo" title="Horas extras por autorizar">
      <QueryState query={query} loadingLabel="Cargando horas extras">
        {({ data }) => (
          <HrRows
            label="Horas extras por autorizar"
            items={data}
            empty="No hay horas extras de su equipo."
            keyOf={(item) => item.id}
            rowOf={overtimeRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function TeamReviews(): JSX.Element {
  const query = useHrQuery(
    '/v1/hr/me/team/performance-reviews',
    performanceReviewListResponseSchema,
  );
  return (
    <HrBlock id="evaluaciones-equipo" title="Evaluaciones de desempeño">
      <QueryState query={query} loadingLabel="Cargando evaluaciones">
        {({ data }) => (
          <HrRows
            label="Evaluaciones de desempeño"
            items={data}
            empty="No hay evaluaciones de su equipo."
            keyOf={(item) => item.id}
            rowOf={reviewRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

export function MyTeam(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Mi equipo"
        description="Lo que le corresponde decidir como jefe inmediato."
        action={<LoadTrainingsLink />}
      />
      <TeamLeaves />
      <TeamOvertime />
      <TeamReviews />
      <TeamMembers />
    </div>
  );
}
