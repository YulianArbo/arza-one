'use client';

import {
  decideEmployeeChangeSchema,
  employeeChangeListSchema,
  EMPLOYEE_CHANGE_FIELDS,
  requestEmployeeChangeSchema,
  type EmployeeChangeList,
} from '@arza/contracts';
import { HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrDialogForm, HrList, optionsOf } from './hr-dialog';
import { useHrQuery } from './hr-queries';

const STATUS = { requested: 'Radicada', resolved: 'Resuelta', rejected: 'Rechazada' } as const;
type Change = EmployeeChangeList['data'][number];

function RequestChange({ path }: { readonly path: string }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Solicitar un cambio protegido"
      title="Solicitar un cambio a Talento Humano"
      description="Seleccione el dato y explique el motivo. Use el canal que Talento Humano le indique para entregar números de documento o datos bancarios."
      fields={[
        {
          key: 'field',
          label: 'Dato que desea actualizar',
          options: optionsOf(EMPLOYEE_CHANGE_FIELDS),
        },
        { key: 'reason', label: 'Motivo de la solicitud' },
      ]}
      schema={requestEmployeeChangeSchema}
      run={(body, csrfToken) => api.post(path, { body, csrfToken })}
      submitLabel="Radicar solicitud"
    />
  );
}

function DecideChange({
  path,
  change,
}: {
  readonly path: string;
  readonly change: Change;
}): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Registrar decisión"
      title="Resolver solicitud de cambio"
      description="Antes de marcarla resuelta, compruebe que la actualización quedó registrada en el sistema correspondiente."
      fields={[
        {
          key: 'decision',
          label: 'Decisión',
          options: [
            { value: 'resolved', label: 'Resuelta' },
            { value: 'rejected', label: 'Rechazada' },
          ],
        },
        { key: 'response', label: 'Respuesta al colaborador' },
      ]}
      schema={decideEmployeeChangeSchema}
      run={(body, csrfToken) =>
        api.post(`${path}/${change.id}/actions/decide`, {
          body,
          csrfToken,
          version: change.version,
        })
      }
      submitLabel="Guardar decisión"
    />
  );
}

export function EmployeeChanges({ employeeId }: { readonly employeeId?: string }): JSX.Element {
  const own = employeeId === undefined;
  const path = own ? '/v1/hr/me/change-requests' : `/v1/hr/employees/${employeeId}/change-requests`;
  const query = useHrQuery(path, employeeChangeListSchema);
  return (
    <HighlightCard title="Solicitudes de cambios protegidos">
      {own ? <RequestChange path={path} /> : null}
      <QueryState query={query} loadingLabel="Cargando las solicitudes de cambio">
        {({ data }) => (
          <HrList
            items={data}
            empty="Todavía no hay solicitudes de cambio."
            keyOf={(change) => change.id}
            render={(change) => (
              <div className="flex flex-col gap-2">
                <p className="font-medium">
                  {EMPLOYEE_CHANGE_FIELDS[change.field]} · {STATUS[change.status]}
                </p>
                <p>{change.reason}</p>
                {change.response === null ? null : (
                  <p>Respuesta de Talento Humano: {change.response}</p>
                )}
                {own || change.status !== 'requested' ? null : (
                  <DecideChange path={path} change={change} />
                )}
              </div>
            )}
          />
        )}
      </QueryState>
    </HighlightCard>
  );
}
