'use client';

import {
  decideEmployeeChangeSchema,
  downloadLinkResponseSchema,
  employeeChangeListSchema,
  EMPLOYEE_CHANGE_FIELDS,
  type EmployeeChangeList,
  type RequestedValue,
} from '@arza/contracts';
import { Badge, Button, HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { useCatalog } from '../organization/queries';
import { ACCOUNT_TYPE_LABELS } from '../parties/labels';
import { RequestChanges } from './employee-change-requests';
import { HrRows, RowActions, type HrRow } from './hr-block';
import { HrDialogForm } from './hr-dialog';
import { useHrAction, useHrQuery } from './hr-queries';

const STATUS = { requested: 'Radicada', resolved: 'Resuelta', rejected: 'Rechazada' } as const;
type Change = EmployeeChangeList['data'][number];

function useLabel(key: string): (code: string) => string {
  const items = useCatalog(key).data?.items ?? [];
  return (code) => items.find((item) => item.code === code)?.label ?? code;
}

/** El valor pedido en palabras; de la cuenta, solo los cuatro últimos dígitos. */
function RequestedLine({ value }: { readonly value: RequestedValue }): JSX.Element {
  const typeLabel = useLabel('identification_types');
  const bankLabel = useLabel('banks');
  const text =
    value.field === 'name'
      ? `${value.first_name} ${value.last_name}`
      : value.field === 'identification'
        ? `${typeLabel(value.id_type)} ${value.id_number}`
        : `${bankLabel(value.bank)} · ${ACCOUNT_TYPE_LABELS[value.account_type]} •••• ${value.last4}`;
  return <p>Valor pedido: {text}</p>;
}

function decisionNote(change: Change): string {
  if (change.requested_value === null) {
    return 'Antes de marcarla resuelta, compruebe que la actualización quedó registrada en el sistema correspondiente.';
  }
  if (change.requested_value.field === 'bank_account') {
    return 'Al aprobar, la cuenta nueva queda registrada en Terceros, pendiente de revisión: Finanzas debe aprobarla antes de usarla para pagos.';
  }
  return 'Al aprobar, el dato se actualiza en Terceros. Revise antes el soporte.';
}

function appliedNote(change: Change): string {
  return change.field === 'bank_account'
    ? 'La cuenta quedó registrada en Terceros, pendiente de la revisión de Finanzas.'
    : 'El cambio quedó aplicado en Terceros.';
}

function DecideChange(props: { readonly path: string; readonly change: Change }): JSX.Element {
  const api = useApiClient();
  const { change } = props;
  return (
    <HrDialogForm
      allowed
      label="Registrar decisión"
      title="Resolver solicitud de cambio"
      description={decisionNote(change)}
      fields={[
        {
          key: 'decision',
          label: 'Decisión',
          options: [
            { value: 'resolved', label: change.requested_value === null ? 'Resuelta' : 'Aprobada' },
            { value: 'rejected', label: 'Rechazada' },
          ],
        },
        { key: 'response', label: 'Respuesta al colaborador' },
      ]}
      schema={decideEmployeeChangeSchema}
      run={(body, csrfToken) =>
        api.post(`${props.path}/${change.id}/actions/decide`, {
          body,
          csrfToken,
          version: change.version,
        })
      }
      submitLabel="Guardar decisión"
    />
  );
}

function OpenSupport(props: { readonly path: string; readonly change: Change }): JSX.Element {
  const api = useApiClient();
  const label = EMPLOYEE_CHANGE_FIELDS[props.change.field];
  const open = useHrAction<undefined, { url: string }>(
    (_, csrfToken) =>
      api.post(`${props.path}/${props.change.id}/support-link`, {
        body: {},
        csrfToken,
        schema: downloadLinkResponseSchema,
      }),
    ({ url }) => {
      window.open(url, '_self');
    },
  );
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Abrir soporte del cambio de ${label.toLowerCase()}`}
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
    </div>
  );
}

interface ChangeProps {
  readonly path: string;
  readonly change: Change;
  readonly own: boolean;
}

function ChangeContent({ path, change, own }: ChangeProps): JSX.Element {
  return (
    <>
      {change.requested_value === null ? null : <RequestedLine value={change.requested_value} />}
      <p>{change.reason}</p>
      {change.applied_at === null ? null : <p>{appliedNote(change)}</p>}
      {change.response === null ? null : <p>Respuesta de Talento Humano: {change.response}</p>}
      {own || change.status !== 'requested' ? null : (
        <RowActions>
          {change.has_support ? <OpenSupport path={path} change={change} /> : null}
          <DecideChange path={path} change={change} />
        </RowActions>
      )}
    </>
  );
}

const STATUS_TONE = { requested: 'warning', resolved: 'success', rejected: 'destructive' } as const;

function changeRow(props: ChangeProps): HrRow {
  const { change } = props;
  return {
    title: EMPLOYEE_CHANGE_FIELDS[change.field],
    status: <Badge tone={STATUS_TONE[change.status]}>{STATUS[change.status]}</Badge>,
    mark: change.status,
    content: <ChangeContent {...props} />,
  };
}

export function EmployeeChanges({ employeeId }: { readonly employeeId?: string }): JSX.Element {
  const own = employeeId === undefined;
  const path = own ? '/v1/hr/me/change-requests' : `/v1/hr/employees/${employeeId}/change-requests`;
  const query = useHrQuery(path, employeeChangeListSchema);
  return (
    <HighlightCard title="Solicitudes de cambios protegidos">
      {own ? <RequestChanges path={path} /> : null}
      <QueryState query={query} loadingLabel="Cargando las solicitudes de cambio">
        {({ data }) => (
          <HrRows
            label="Solicitudes de cambios protegidos"
            items={data}
            empty="Todavía no hay solicitudes de cambio."
            keyOf={(change) => change.id}
            rowOf={(change) => changeRow({ path, change, own })}
          />
        )}
      </QueryState>
    </HighlightCard>
  );
}
