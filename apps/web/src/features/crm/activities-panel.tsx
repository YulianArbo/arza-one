'use client';

import type { CrmActivity } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { CalendarClock } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { CompleteActivityForm, NewActivityForm, type ActivityTarget } from './activity-forms';
import { ACTIVITY_TYPES, CRM_PATHS } from './labels';
import { useActivities, type Filters } from './queries';

// Actividades de un prospecto u oportunidad, y la agenda de la persona (B22). Una pendiente cuya
// hora ya pasó se marca «Atrasada».

function recordLink(activity: CrmActivity): JSX.Element {
  const href =
    activity.record.kind === 'lead'
      ? CRM_PATHS.lead(activity.record.id)
      : CRM_PATHS.opportunity(activity.record.id);
  return (
    <Link href={href} className="text-primary underline-offset-4 hover:underline">
      {activity.record.code} · {activity.record.label}
    </Link>
  );
}

interface RowOptions {
  readonly showRecord: boolean;
  readonly canUpdate: boolean;
}

function activityRow(activity: CrmActivity, options: RowOptions): HrRow {
  const pending = activity.done_at === null;
  const late = pending && new Date(activity.due_at) < new Date();
  return {
    title: activity.subject,
    detail: `${ACTIVITY_TYPES[activity.type]} · ${formatDateTime(activity.due_at)}`,
    status: (
      <span className="flex flex-wrap gap-1.5">
        <Badge tone={pending ? 'neutral' : 'success'}>{pending ? 'Pendiente' : 'Hecha'}</Badge>
        {late ? <Badge tone="warning">Atrasada</Badge> : null}
      </span>
    ),
    mark: pending ? 'pendiente' : 'hecha',
    content: (
      <>
        <FactList
          facts={[
            ...(options.showRecord ? [{ label: 'Registro', value: recordLink(activity) }] : []),
            { label: 'Responsable', value: activity.assignee?.name ?? '—' },
            ...(activity.outcome === null ? [] : [{ label: 'Resultado', value: activity.outcome }]),
          ]}
        />
        {pending && options.canUpdate ? <CompleteAction activity={activity} /> : null}
      </>
    ),
  };
}

function CompleteAction({ activity }: { readonly activity: CrmActivity }): JSX.Element {
  return (
    <RowActions>
      <RecordDialog
        triggerLabel="Marcar hecha"
        triggerAriaLabel={`Marcar hecha: ${activity.subject}`}
        variant="outline"
        title="Marcar la actividad como hecha"
        description={activity.subject}
      >
        {(close) => <CompleteActivityForm activity={activity} onDone={close} />}
      </RecordDialog>
    </RowActions>
  );
}

function ActivityTable(props: {
  readonly activities: readonly CrmActivity[];
  readonly showRecord: boolean;
  readonly canUpdate: boolean;
}): JSX.Element {
  if (props.activities.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock />}
        title="No hay actividades"
        description="Agende llamadas, reuniones y tareas para no perder el seguimiento."
      />
    );
  }
  return (
    <HrRows
      label="Actividades"
      items={props.activities}
      empty=""
      keyOf={(activity) => activity.id}
      rowOf={(activity) => activityRow(activity, props)}
    />
  );
}

export function ActivityList(props: {
  readonly filters: Filters;
  readonly showRecord: boolean;
  readonly canUpdate: boolean;
}): JSX.Element {
  const query = useActivities(props.filters);
  return (
    <QueryState query={query} loadingLabel="Cargando las actividades">
      {(data) => (
        <ActivityTable
          activities={data.data}
          showRecord={props.showRecord}
          canUpdate={props.canUpdate}
        />
      )}
    </QueryState>
  );
}

/** Actividades de un prospecto o de una oportunidad, con el botón para agendar otra. */
export function ActivitiesPanel(props: {
  readonly target: ActivityTarget;
  /** El registro sigue abierto: se pueden agendar actividades nuevas. */
  readonly open: boolean;
}): JSX.Element {
  const { can } = usePermissions();
  const canUpdate = can(
    props.target.leadId === null ? 'crm.opportunity.update' : 'crm.lead.update',
  );
  const filters =
    props.target.leadId === null
      ? { opportunity_id: props.target.opportunityId, view: 'all' }
      : { lead_id: props.target.leadId, view: 'all' };
  return (
    <HrBlock
      id="actividades"
      title="Actividades"
      action={
        canUpdate && props.open ? (
          <RecordDialog
            triggerLabel="Agendar actividad"
            variant="outline"
            title="Agendar actividad"
            description="Una llamada, reunión, tarea o correo, con su día y hora."
          >
            {(close) => <NewActivityForm target={props.target} onDone={close} />}
          </RecordDialog>
        ) : null
      }
    >
      <ActivityList filters={filters} showRecord={false} canUpdate={canUpdate} />
    </HrBlock>
  );
}
