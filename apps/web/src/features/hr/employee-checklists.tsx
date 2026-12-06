'use client';

import { completeOnboardingTaskSchema, type OnboardingTask } from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { bogotaToday } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { HrForm } from './hr-form';

/** Texto opcional del formulario: vacío viaja como nulo. */
function optionalText(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

export function CompleteTask({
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
            { key: 'note', label: 'Observación' },
          ]}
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
