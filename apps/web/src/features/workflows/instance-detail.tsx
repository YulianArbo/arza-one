'use client';

import type { InstanceView, TaskSummary } from '@arza/contracts';
import { Badge, Button, FactList, HighlightCard, SectionTabs } from '@arza/ui';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordActivity } from '../records/record-activity';
import { TASK_STATUS_LABELS, TASK_STATUS_TONES, WF_PATHS, personName } from './labels';
import { useInstanceAction } from './mutations';
import { useInstance } from './queries';
import { responsibleOf } from './task-detail';
import { WorkflowActions } from './workflow-actions';
import { WorkflowHistory } from './workflow-history';

function StatusBadge({ task }: { readonly task: TaskSummary }): JSX.Element {
  return <Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge>;
}

function taskCells(task: TaskSummary): readonly ReactNode[] {
  return [
    <Link key="tarea" className="text-primary underline" href={WF_PATHS.task(task.id)}>
      {task.title}
    </Link>,
    responsibleOf(task),
    <StatusBadge key="estado" task={task} />,
    formatDateTime(task.due_at),
  ];
}

/** La misma tarea en el celular. */
function taskRow(task: TaskSummary): HrRow {
  return {
    title: task.title,
    detail: responsibleOf(task),
    status: <StatusBadge task={task} />,
    content: (
      <>
        <FactList facts={[{ label: 'Vence', value: formatDateTime(task.due_at) }]} />
        <RowActions>
          <Button asChild size="sm">
            <Link href={WF_PATHS.task(task.id)}>Abrir la tarea</Link>
          </Button>
        </RowActions>
      </>
    ),
  };
}

function InstanceTasks({ tasks }: { readonly tasks: readonly TaskSummary[] }): JSX.Element {
  return (
    <RecordTable
      label="Tareas del trámite"
      headers={['Tarea', 'Responsable', 'Estado', 'Vence']}
      items={tasks}
      keyOf={(task) => task.id}
      cellsOf={taskCells}
      rowOf={taskRow}
    />
  );
}

function ActionsCard({ instance }: { readonly instance: InstanceView }): JSX.Element {
  const act = useInstanceAction(instance.id);
  return (
    <HighlightCard
      title="Acciones del trámite"
      description={
        instance.due_at === null ? undefined : `Vence: ${formatDateTime(instance.due_at)}`
      }
    >
      {instance.completed_at === null ? (
        <WorkflowActions
          actions={instance.actions}
          pending={act.pending}
          error={act.error}
          onAction={(action, comment) => {
            act.execute({ action, comment });
          }}
        />
      ) : (
        <p className="text-muted-foreground">
          El trámite terminó el {formatDateTime(instance.completed_at)}.
        </p>
      )}
      {act.dialog}
    </HighlightCard>
  );
}

function InstanceTabs({ instance }: { readonly instance: InstanceView }): JSX.Element {
  return (
    <SectionTabs
      label="Secciones del trámite"
      tabs={[
        {
          id: 'tareas',
          label: 'Tareas',
          content: () => <InstanceTasks tasks={instance.tasks} />,
        },
        {
          id: 'historial',
          label: 'Historial',
          content: () => <WorkflowHistory history={instance.history} />,
        },
        {
          id: 'actividad',
          label: 'Comentarios y adjuntos',
          content: () => (
            <RecordActivity
              record={{ entity_type: 'wf_instance', entity_id: instance.id }}
              writePermissions={['wf.task.work']}
            />
          ),
        },
      ]}
    />
  );
}

function InstanceBody({ instance }: { readonly instance: InstanceView }): JSX.Element {
  const { workflow, state } = instance;
  const description = `${workflow.name} (versión ${String(workflow.version)}) · iniciado por ${personName(instance.started_by)} el ${formatDateTime(instance.started_at)}`;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={instance.title}
        description={description}
        status={<Badge tone="info">Paso actual: {state.label}</Badge>}
      />
      <ActionsCard instance={instance} />
      <InstanceTabs instance={instance} />
    </div>
  );
}

/** Un trámite: paso actual, acciones posibles, sus tareas y el historial. */
export function InstanceDetail({ id }: { readonly id: string }): JSX.Element {
  const instance = useInstance(id);
  return (
    <QueryState query={instance} loadingLabel="Cargando el trámite">
      {(data) => <InstanceBody instance={data} />}
    </QueryState>
  );
}
