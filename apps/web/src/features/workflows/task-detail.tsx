'use client';

import type { TaskSummary, TaskView } from '@arza/contracts';
import {
  Badge,
  FactList,
  HighlightCard,
  ProgressPath,
  SectionTabs,
  type Fact,
  type SectionTab,
} from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  REASON_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  WF_PATHS,
  personName,
} from './labels';
import { useTask } from './queries';
import {
  CompletePanel,
  DecisionPanel,
  HandOverPanels,
  StartPanel,
  useHandOver,
} from './task-panels';
import { WorkflowHistory } from './workflow-history';

/** Quién la atiende: la persona, el rol o nadie todavía. */
export function responsibleOf(task: TaskSummary): string {
  if (task.assignee !== null) return personName(task.assignee);
  if (task.assignee_role !== null) return `Rol ${task.assignee_role}`;
  return 'Sin responsable';
}

function peopleFacts(task: TaskView): readonly Fact[] {
  return [
    ...(task.escalated_to === null
      ? []
      : [{ label: 'Escalada a', value: personName(task.escalated_to) }]),
    ...(task.delegated_from === null
      ? []
      : [{ label: 'Delegada por', value: personName(task.delegated_from) }]),
  ];
}

function TaskFacts({ task }: { readonly task: TaskView }): JSX.Element {
  const { instance } = task;
  return (
    <HighlightCard title="Datos de la tarea">
      <FactList
        facts={[
          { label: 'Vence', value: formatDateTime(task.due_at) },
          { label: 'Responsable', value: responsibleOf(task) },
          {
            label: 'Trámite',
            value: (
              <Link className="text-primary underline" href={WF_PATHS.instance(instance.id)}>
                {instance.title}
              </Link>
            ),
          },
          { label: 'Flujo', value: instance.workflow_name },
          { label: 'Paso actual', value: instance.state.label },
          {
            label: 'Por qué la ve',
            value: task.reason === null ? '—' : REASON_LABELS[task.reason],
          },
          ...peopleFacts(task),
        ]}
      />
    </HighlightCard>
  );
}

/** Lo que recorre una tarea. Vencida y cancelada se salen: las dice el estado del encabezado. */
const TASK_PATH = ['pending', 'in_progress', 'completed'] as const;

function TaskProgress({ task }: { readonly task: TaskView }): JSX.Element | null {
  const current = TASK_PATH.findIndex((status) => status === task.status);
  if (current < 0) return null;
  return (
    <ProgressPath
      steps={TASK_PATH.map((status) => TASK_STATUS_LABELS[status])}
      status={TASK_STATUS_LABELS[task.status]}
      current={current}
    />
  );
}

function ActionCard({ task }: { readonly task: TaskView }): JSX.Element | null {
  if (!task.can_act) return null;
  return (
    <HighlightCard title={task.kind === 'approval' ? 'Su decisión' : 'Qué hacer'}>
      <StartPanel task={task} />
      {task.kind === 'approval' ? <DecisionPanel task={task} /> : <CompletePanel task={task} />}
    </HighlightCard>
  );
}

function TaskStatus({ task }: { readonly task: TaskView }): JSX.Element {
  return (
    <span className="flex flex-wrap gap-2">
      <Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge>
      <Badge tone={PRIORITY_TONES[task.priority]}>
        Prioridad: {PRIORITY_LABELS[task.priority].toLowerCase()}
      </Badge>
    </span>
  );
}

function TaskBody({ task }: { readonly task: TaskView }): JSX.Element {
  const handOver = useHandOver(task);
  const handOverTab: SectionTab = {
    id: 'entregar',
    label: 'Delegar o reasignar',
    content: () => <HandOverPanels task={task} {...handOver} />,
  };
  const tabs: readonly SectionTab[] = [
    { id: 'datos', label: 'Datos', content: () => <TaskFacts task={task} /> },
    ...(handOver.canDelegate || handOver.canReassign ? [handOverTab] : []),
    {
      id: 'historial',
      label: 'Historial',
      content: () => <WorkflowHistory history={task.history} />,
    },
  ];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={task.title}
        description="Tarea del motor de flujos."
        status={<TaskStatus task={task} />}
      />
      <TaskProgress task={task} />
      <ActionCard task={task} />
      <SectionTabs label="Secciones de la tarea" tabs={tabs} />
    </div>
  );
}

/** Una tarea: sus datos, lo que la persona puede hacer y el historial del trámite. */
export function TaskDetail({ id }: { readonly id: string }): JSX.Element {
  const task = useTask(id);
  return (
    <QueryState query={task} loadingLabel="Cargando la tarea">
      {(data) => <TaskBody task={data} />}
    </QueryState>
  );
}
