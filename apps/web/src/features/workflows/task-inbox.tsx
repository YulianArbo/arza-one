'use client';

import type { TaskSummary } from '@arza/contracts';
import { Badge, Button, EmptyState, FactList } from '@arza/ui';
import { ListTodo } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  REASON_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  WF_PATHS,
} from './labels';
import { useMyTasks, type InboxView } from './queries';

// Bandeja «Mis tareas» (ficha 17.5): una sola bandeja para todos los módulos, con vencimientos y
// prioridad. Primero las vencidas, luego las que vencen antes.

const VIEWS: readonly { readonly value: InboxView; readonly label: string }[] = [
  { value: 'open', label: 'Abiertas' },
  { value: 'overdue', label: 'Vencidas' },
  { value: 'closed', label: 'Cerradas' },
];

const EMPTY: Readonly<Record<InboxView, string>> = {
  open: 'No tiene tareas pendientes. Cuando un trámite le asigne una, aparecerá aquí.',
  overdue: 'No tiene tareas vencidas.',
  closed: 'Todavía no ha cerrado tareas.',
};

function taskRow(task: TaskSummary): HrRow {
  return {
    title: task.title,
    detail: `${task.instance.workflow_name} · Vence: ${formatDateTime(task.due_at)}`,
    status: (
      <span className="flex flex-wrap gap-1.5">
        <Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge>
        <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
      </span>
    ),
    mark: task.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Trámite', value: task.instance.title },
            {
              label: 'Por qué la ve',
              value: task.reason === null ? '—' : REASON_LABELS[task.reason],
            },
          ]}
        />
        <RowActions>
          <Button asChild size="sm">
            <Link href={WF_PATHS.task(task.id)}>Abrir la tarea</Link>
          </Button>
        </RowActions>
      </>
    ),
  };
}

function ViewSwitch(props: {
  readonly view: InboxView;
  readonly onChange: (view: InboxView) => void;
}): JSX.Element {
  return (
    <div role="group" aria-label="Qué tareas ver" className="flex flex-wrap gap-2">
      {VIEWS.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={option.value === props.view ? 'primary' : 'outline'}
          aria-pressed={option.value === props.view}
          onClick={() => {
            props.onChange(option.value);
          }}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

function TaskList(props: {
  readonly tasks: readonly TaskSummary[];
  readonly view: InboxView;
}): JSX.Element {
  if (props.tasks.length === 0) {
    return <EmptyState title="Sin tareas" description={EMPTY[props.view]} icon={<ListTodo />} />;
  }
  return (
    <HrRows label="Tareas" items={props.tasks} empty="" keyOf={(task) => task.id} rowOf={taskRow} />
  );
}

/** «Mis tareas»: abiertas, vencidas o cerradas. */
export function TaskInbox(): JSX.Element {
  const [view, setView] = useState<InboxView>('open');
  const tasks = useMyTasks(view);
  return (
    <div className="flex flex-col gap-4">
      <ViewSwitch view={view} onChange={setView} />
      <QueryState query={tasks} loadingLabel="Cargando sus tareas">
        {(data) => <TaskList tasks={data.data} view={view} />}
      </QueryState>
    </div>
  );
}
