'use client';

import type { TaskSummary } from '@arza/contracts';
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  FactList,
  Label,
  Pager,
  SelectField,
  useCursorTrail,
} from '@arza/ui';
import { LayoutList } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { TASK_STATUS_LABELS, TASK_STATUS_TONES, WF_PATHS, personName } from './labels';
import { useTaskBoard, type BoardFilters } from './queries';
import { responsibleOf } from './task-detail';

// Tablero de tareas (ficha 17.5): todas las tareas de la empresa, para quien las supervisa. Una
// tarea vencida y escalada al jefe inmediato queda visible aquí.

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  ...Object.entries(TASK_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

function StatusBadge({ task }: { readonly task: TaskSummary }): JSX.Element {
  return <Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge>;
}

function escalatedTo(task: TaskSummary): string {
  return task.escalated_at === null ? '—' : personName(task.escalated_to);
}

function boardCells(task: TaskSummary): readonly ReactNode[] {
  return [
    <Link
      key="tarea"
      className="font-medium text-primary underline"
      href={WF_PATHS.instance(task.instance.id)}
    >
      {task.title}
    </Link>,
    responsibleOf(task),
    <StatusBadge key="estado" task={task} />,
    formatDateTime(task.due_at),
    escalatedTo(task),
  ];
}

/** La misma tarea en el celular. */
function boardRow(task: TaskSummary): HrRow {
  return {
    title: task.title,
    detail: responsibleOf(task),
    status: <StatusBadge task={task} />,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Vence', value: formatDateTime(task.due_at) },
            { label: 'Escalada a', value: escalatedTo(task) },
          ]}
        />
        <RowActions>
          <Button asChild size="sm">
            <Link href={WF_PATHS.instance(task.instance.id)}>Abrir el trámite</Link>
          </Button>
        </RowActions>
      </>
    ),
  };
}

function Filters(props: {
  readonly filters: BoardFilters;
  readonly onChange: (filters: BoardFilters) => void;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="w-48">
        <SelectField
          id="tablero-estado"
          label="Estado"
          required={false}
          options={STATUS_OPTIONS}
          value={props.filters.status}
          onChange={(event) => {
            props.onChange({ ...props.filters, status: event.target.value });
          }}
        />
      </div>
      <div className="flex items-center gap-2 pb-2">
        <Checkbox
          id="tablero-escaladas"
          checked={props.filters.escalated}
          onChange={(event) => {
            props.onChange({ ...props.filters, escalated: event.target.checked });
          }}
        />
        <Label htmlFor="tablero-escaladas">Solo las escaladas</Label>
      </div>
    </div>
  );
}

/** Tablero de todas las tareas, por estado y escalamiento, por páginas. */
export function TaskBoard(): JSX.Element {
  const [filters, setFilters] = useState<BoardFilters>({ status: '', escalated: false });
  const trail = useCursorTrail();
  const page = useTaskBoard(filters, trail.cursor);
  return (
    <div className="flex flex-col gap-4">
      <Filters
        filters={filters}
        onChange={(next) => {
          setFilters(next);
          trail.reset();
        }}
      />
      <QueryState query={page} loadingLabel="Cargando el tablero">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              title="Sin tareas"
              description="No hay tareas con estos filtros."
              icon={<LayoutList />}
            />
          ) : (
            <div className="flex flex-col gap-3">
              <RecordTable
                label="Tablero de tareas"
                headers={['Tarea', 'Responsable', 'Estado', 'Vence', 'Escalada a']}
                items={data.data}
                keyOf={(task) => task.id}
                cellsOf={boardCells}
                rowOf={boardRow}
              />
              <Pager page={data} {...trail.pager} />
            </div>
          )
        }
      </QueryState>
    </div>
  );
}
