'use client';

import {
  completeOnboardingTaskSchema,
  downloadLinkResponseSchema,
  type EmployeeDetail,
  type OnboardingTask,
} from '@arza/contracts';
import { Badge, Button } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { bogotaToday } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import type { HrAttachment } from './hr-attachment';
import { HrBlock, HrRows, RowActions, type HrRow } from './hr-block';
import { HrForm } from './hr-form';
import { useHrAction } from './hr-queries';

// Tareas de inducción de la ficha. Desde el B51 (E7.2, decisión 61) se completan con un soporte
// revisado por el antivirus: obligatorio en la inducción institucional y en la de SST.

/** Texto opcional del formulario: vacío viaja como nulo. */
function optionalText(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

/** El campo del soporte, con su obligatoriedad a la vista. */
export function taskSupport(required: boolean): HrAttachment {
  return {
    key: 'support_file_id',
    label: required
      ? 'Soporte de la inducción (obligatorio): PDF o imagen'
      : 'Soporte (opcional): PDF o imagen',
  };
}

function CompleteTask({
  task,
  allowed,
}: {
  readonly task: OnboardingTask;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  return (
    <NewRecord
      allowed={allowed && task.done_on === null}
      label={`Completar ${task.title}`}
      title="Completar tarea de inducción"
      description={task.title}
    >
      {(close) => (
        <HrForm
          fields={[
            { key: 'done_on', label: 'Fecha de realización', type: 'date', value: bogotaToday() },
            { key: 'note', label: 'Observación', required: false },
          ]}
          attachment={taskSupport(task.support_required)}
          schema={completeOnboardingTaskSchema}
          prepare={(values) => ({ ...values, note: optionalText(values['note']) })}
          run={(body, csrfToken) =>
            api.post(
              `/v1/hr/employees/${task.employee.id}/onboarding/${task.id}/actions/complete`,
              { body, csrfToken, version: task.version },
            )
          }
          label="Completar tarea"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

/** Abre el soporte con el que se completó la tarea, en la misma pestaña. */
function OpenTaskSupport({ task }: { readonly task: OnboardingTask }): JSX.Element {
  const api = useApiClient();
  const open = useHrAction<undefined, { url: string }>(
    (_, csrfToken) =>
      api.post(`/v1/hr/employees/${task.employee.id}/onboarding/${task.id}/support/download-link`, {
        body: {},
        csrfToken,
        schema: downloadLinkResponseSchema,
      }),
    ({ url }) => {
      window.open(url, '_self');
    },
  );
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Abrir soporte de ${task.title}`}
        pending={open.pending}
        failed={open.error !== null}
        disabled={open.pending}
        onClick={() => {
          open.execute(undefined);
        }}
      >
        Abrir soporte
      </Button>
      {open.error === null ? null : <FormError error={open.error} />}
      {open.dialog}
    </>
  );
}

function taskRow(task: OnboardingTask, allowed: boolean): HrRow {
  const pending = task.done_on === null;
  const acts = allowed && (pending || task.has_support);
  return {
    title: task.title,
    detail: [
      ...(task.responsible === null ? [] : [`Responsable: ${task.responsible.name}`]),
      ...(pending && task.support_required ? ['Se completa con soporte'] : []),
    ].join(' · '),
    status: (
      <Badge tone={pending ? 'warning' : 'success'}>
        {task.done_on === null
          ? `Pendiente · vence ${formatDate(task.due_on)}`
          : `Realizada el ${formatDate(task.done_on)}`}
      </Badge>
    ),
    mark: String(task.version),
    content: acts ? (
      <RowActions>
        {task.has_support ? <OpenTaskSupport task={task} /> : null}
        <CompleteTask task={task} allowed={allowed} />
      </RowActions>
    ) : null,
  };
}

export function OnboardingSection(props: {
  readonly record: EmployeeDetail;
  readonly allowed: boolean;
}): JSX.Element | null {
  if (props.record.onboarding.length === 0) return null;
  return (
    <HrBlock id="onboarding" title="Inducción">
      <HrRows
        label="Inducción"
        items={props.record.onboarding}
        empty="No hay tareas de inducción."
        keyOf={(task) => task.id}
        rowOf={(task) => taskRow(task, props.allowed)}
      />
    </HrBlock>
  );
}
