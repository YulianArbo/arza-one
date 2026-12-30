'use client';

import type { Activity } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { RecordTable } from '../../components/record-table';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { ActiveBadge, RecordDialog } from '../organization/record-dialog';
import { ActivityForm } from './activity-form';
import { DATA_CATEGORY_LABELS, HOLDER_TYPE_LABELS } from './labels';
import { useActivities } from './queries';

// Privacidad › Actividades de tratamiento (B17; Ley 1581, art. 4): qué datos, de quién, para qué,
// con qué fundamento, por cuánto tiempo y con qué encargados.

function dataOf(activity: Activity): string {
  return activity.data_categories.map((item) => DATA_CATEGORY_LABELS[item]).join(', ');
}

function holdersOf(activity: Activity): string {
  return activity.holder_types.map((item) => HOLDER_TYPE_LABELS[item]).join(', ');
}

function StatusBadges({ activity }: { readonly activity: Activity }): JSX.Element {
  return (
    <span className="flex flex-wrap gap-1">
      <ActiveBadge active={activity.status === 'active'} />
      {activity.sensitive ? <Badge tone="warning">Datos sensibles</Badge> : null}
    </span>
  );
}

function EditActivity({ activity }: { readonly activity: Activity }): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Editar"
      triggerAriaLabel={`Editar la actividad ${activity.name}`}
      variant="outline"
      title={`Editar ${activity.name}`}
      description="Los cambios quedan en la auditoría."
    >
      {(close) => <ActivityForm activity={activity} onDone={close} />}
    </RecordDialog>
  );
}

function activityRow(activity: Activity): HrRow {
  return {
    title: activity.name,
    detail: holdersOf(activity),
    status: <StatusBadges activity={activity} />,
    mark: String(activity.version),
    content: (
      <>
        <FactList
          facts={[
            { label: 'Datos', value: dataOf(activity) },
            { label: 'Conservación', value: activity.retention },
          ]}
        />
        <RowActions>
          <EditActivity activity={activity} />
        </RowActions>
      </>
    ),
  };
}

function ActivitiesTable({ items }: { readonly items: readonly Activity[] }): JSX.Element {
  return (
    <RecordTable
      label="Registro de actividades de tratamiento"
      headers={['Actividad', 'Datos', 'Titulares', 'Conservación', 'Estado', '']}
      items={items}
      keyOf={(activity) => activity.id}
      cellsOf={(activity) => [
        <span key="name" className="font-medium">
          {activity.name}
        </span>,
        dataOf(activity),
        holdersOf(activity),
        activity.retention,
        <StatusBadges key="status" activity={activity} />,
        <EditActivity key="edit" activity={activity} />,
      ]}
      rowOf={activityRow}
    />
  );
}

export function ActivitiesPanel(): JSX.Element {
  const activities = useActivities();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <RecordDialog
          triggerLabel="Registrar actividad"
          title="Registrar una actividad de tratamiento"
          description="Qué datos personales se tratan, de quiénes, para qué y por cuánto tiempo."
        >
          {(close) => <ActivityForm activity={null} onDone={close} />}
        </RecordDialog>
      </div>
      <QueryState query={activities} loadingLabel="Cargando las actividades de tratamiento">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              title="Todavía no hay actividades registradas"
              description="Registre cada uso de datos personales: clientes, proveedores, selección, nómina…"
            />
          ) : (
            <ActivitiesTable items={data.data} />
          )
        }
      </QueryState>
    </div>
  );
}
