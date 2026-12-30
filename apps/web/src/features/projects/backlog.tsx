'use client';

import {
  isWorkItem,
  type ProjectDetail,
  type ProjectItem,
  type ProjectSprint,
} from '@arza/contracts';
import { Badge, EmptyState, FactList, SelectField } from '@arza/ui';
import { ListTodo } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { ItemForm } from './item-form';
import {
  ITEM_PRIORITIES,
  ITEM_STATUS_TONES,
  ITEM_STATUSES,
  ITEM_TYPE_TONES,
  ITEM_TYPES,
  itemLabel,
} from './labels';
import { useProjectAction, useProjectItems } from './queries';

// Lista de pendientes (B26, ficha 17.8): épicas, historias, tareas y defectos del proyecto, con su
// código. Desde aquí se crean y editan, y se llevan a una iteración planeada o en curso. Sin
// criterios de aceptación un ítem no entra a una iteración: la lista lo marca.

interface Props {
  readonly project: ProjectDetail;
}

function useItemSave(project: ProjectDetail, item: ProjectItem | null, onDone: () => void) {
  const api = useApiClient();
  return useProjectAction<object>(async (body, csrfToken) => {
    if (item === null) {
      await api.post(`/v1/projects/${project.id}/items`, { body, csrfToken });
    } else {
      await api.put(`/v1/projects/${project.id}/items/${item.id}`, {
        body,
        version: item.version,
        csrfToken,
      });
    }
  }, onDone);
}

function SaveItem(
  props: Props & {
    readonly item: ProjectItem | null;
    readonly items: readonly ProjectItem[];
    readonly onDone: () => void;
  },
): JSX.Element {
  const save = useItemSave(props.project, props.item, props.onDone);
  const parents = props.items.filter((item) => item.id !== props.item?.id);
  return <ItemForm project={props.project} item={props.item} parents={parents} action={save} />;
}

/** Iteraciones donde puede entrar un ítem: las planeadas y la que está en curso. */
function openSprints(project: ProjectDetail): ProjectSprint[] {
  return project.sprints.filter((sprint) => sprint.status !== 'closed');
}

function PlanSelect(props: Props & { readonly item: ProjectItem }): JSX.Element {
  const api = useApiClient();
  const { item } = props;
  const plan = useProjectAction<string | null>((sprintId, csrfToken) =>
    api.post(`/v1/projects/${props.project.id}/items/${item.id}/actions/plan`, {
      body: { sprint_id: sprintId },
      version: item.version,
      csrfToken,
    }),
  );
  const options = [
    { value: '', label: 'Pendientes (sin iteración)' },
    ...openSprints(props.project).map((sprint) => ({ value: sprint.id, label: sprint.name })),
  ];
  return (
    <>
      <SelectField
        id={`iteracion-${item.id}`}
        label="Iteración"
        aria-label={`Iteración de ${itemLabel(item)}`}
        options={options}
        value={item.sprint_id ?? ''}
        disabled={plan.pending}
        onChange={(event) => {
          plan.execute(event.target.value === '' ? null : event.target.value);
        }}
      />
      {plan.error === null ? null : <FormError error={plan.error} />}
      {plan.dialog}
    </>
  );
}

function sprintName(project: ProjectDetail, sprintId: string | null): string {
  if (sprintId === null) return 'Pendientes';
  return project.sprints.find((sprint) => sprint.id === sprintId)?.name ?? 'Iteración';
}

function ItemTitle({ item }: { readonly item: ProjectItem }): JSX.Element {
  return (
    <>
      <span className="font-medium">{itemLabel(item)}</span>
      <p className="text-xs text-muted-foreground">
        {item.code}
        {item.parent === null ? '' : ` · en ${itemLabel(item.parent)}`}
      </p>
      {isWorkItem(item.type) && item.acceptance_criteria === null ? (
        <Badge tone="warning">Sin criterios de aceptación</Badge>
      ) : null}
    </>
  );
}

function EditItem(
  props: Props & { readonly item: ProjectItem; readonly items: readonly ProjectItem[] },
): JSX.Element {
  const label = itemLabel(props.item);
  return (
    <RecordDialog
      triggerLabel="Editar"
      triggerAriaLabel={`Editar ${label}`}
      variant="outline"
      title={`Editar ${label}`}
      description="Un ítem en una iteración debe conservar sus criterios de aceptación."
    >
      {(close) => (
        <SaveItem project={props.project} item={props.item} items={props.items} onDone={close} />
      )}
    </RecordDialog>
  );
}

type RowProps = Props & { readonly item: ProjectItem; readonly items: readonly ProjectItem[] };

function canEdit({ item, project }: RowProps): boolean {
  return project.can.manage_items && item.status !== 'done';
}

/** La iteración del ítem: una lista para llevarlo a otra o, si no puede cambiar, su nombre. */
function SprintCell(props: RowProps): JSX.Element {
  const { item, project } = props;
  if (canEdit(props) && isWorkItem(item.type)) return <PlanSelect project={project} item={item} />;
  return <>{sprintName(project, item.sprint_id)}</>;
}

function StatusBadge({ item }: { readonly item: ProjectItem }): JSX.Element {
  return <Badge tone={ITEM_STATUS_TONES[item.status]}>{ITEM_STATUSES[item.status]}</Badge>;
}

function itemCells(props: RowProps): readonly ReactNode[] {
  const { item } = props;
  return [
    <ItemTitle key="item" item={item} />,
    <Badge key="tipo" tone={ITEM_TYPE_TONES[item.type]}>
      {ITEM_TYPES[item.type]}
    </Badge>,
    <StatusBadge key="estado" item={item} />,
    ITEM_PRIORITIES[item.priority],
    item.assignee?.name ?? 'Sin asignar',
    <SprintCell key="iteracion" {...props} />,
    canEdit(props) ? <EditItem key="editar" {...props} /> : null,
  ];
}

/** El mismo ítem en el celular. */
function itemRow(props: RowProps): HrRow {
  const { item, project } = props;
  const missing = isWorkItem(item.type) && item.acceptance_criteria === null;
  const editable = canEdit(props) && isWorkItem(item.type);
  return {
    code: item.code,
    title: itemLabel(item),
    detail: `${ITEM_TYPES[item.type]} · ${item.assignee?.name ?? 'Sin asignar'}`,
    status: <StatusBadge item={item} />,
    mark: item.status,
    content: (
      <>
        {missing ? <Badge tone="warning">Sin criterios de aceptación</Badge> : null}
        <FactList
          facts={[
            ...(item.parent === null ? [] : [{ label: 'En', value: itemLabel(item.parent) }]),
            { label: 'Prioridad', value: ITEM_PRIORITIES[item.priority] },
            ...(editable
              ? []
              : [{ label: 'Iteración', value: sprintName(project, item.sprint_id) }]),
          ]}
        />
        {editable ? <SprintCell {...props} /> : null}
        <RowActions>{canEdit(props) ? <EditItem {...props} /> : null}</RowActions>
      </>
    ),
  };
}

function ItemsTable(props: Props & { readonly items: readonly ProjectItem[] }): JSX.Element {
  if (props.items.length === 0) {
    return (
      <EmptyState
        icon={<ListTodo />}
        title="La lista de pendientes está vacía"
        description="Cree las épicas y las historias del proyecto, con sus criterios de aceptación."
      />
    );
  }
  return (
    <RecordTable
      label="Lista de pendientes"
      headers={['Ítem', 'Tipo', 'Estado', 'Prioridad', 'A cargo de', 'Iteración', 'Acción']}
      items={props.items}
      keyOf={(item) => item.id}
      cellsOf={(item) => itemCells({ ...props, item })}
      rowOf={(item) => itemRow({ ...props, item })}
    />
  );
}

export function BacklogPanel({ project }: Props): JSX.Element {
  const items = useProjectItems(project.id, {});
  return (
    <QueryState query={items} loadingLabel="Cargando la lista de pendientes">
      {(data) => (
        <div className="flex flex-col gap-4">
          {project.can.manage_items ? (
            <div>
              <RecordDialog
                triggerLabel="Nuevo ítem"
                variant="outline"
                title="Nuevo ítem"
                description="Épica, historia, tarea o defecto, con su código del proyecto."
              >
                {(close) => (
                  <SaveItem project={project} item={null} items={data.data} onDone={close} />
                )}
              </RecordDialog>
            </div>
          ) : null}
          <ItemsTable project={project} items={data.data} />
        </div>
      )}
    </QueryState>
  );
}
