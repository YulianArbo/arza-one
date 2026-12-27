'use client';

import {
  PPE_STATES,
  addPositionPpeSchema,
  positionPpeListResponseSchema,
  ppeStatusListResponseSchema,
  sstCreatedResponseSchema,
  updatePositionPpeSchema,
  type PositionPpe,
  type PpeStatus,
} from '@arza/contracts';
import { Badge, SelectField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrActionButton, HrDialogForm, HrList, HrSection } from '../hr/hr-dialog';
import { usePermissions } from '../session/permissions';
import { usePositions, useSstEmployees } from './sst-options';
import { SST_KEY, useSstQuery } from './sst-queries';

// EPP por cargo (B51, E7, decisiones 59 y 60): SST define qué elementos necesita cada cargo, con su
// cantidad y cada cuántos meses se renuevan, y consulta qué le falta o toca renovar a cada
// colaborador antes de registrar una entrega.

const REFRESH = [SST_KEY];
const STATE_TONE = { pending: 'warning', renew: 'destructive', delivered: 'success' } as const;

function renewalOf(value: string | undefined): number | null {
  return value === undefined || value.trim() === '' ? null : Number(value);
}

function NewNeed(props: { readonly items: readonly { value: string; label: string }[] }) {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const allowed = canAll('sst.ppe.manage');
  const positions = usePositions(allowed);
  return (
    <HrDialogForm
      allowed={allowed}
      label="Agregar elemento a un cargo"
      title="Agregar un elemento de protección a un cargo"
      description="Indique cada cuántos meses se renueva; déjelo vacío si no se renueva."
      fields={[
        { key: 'position_id', label: 'Cargo', options: positions },
        { key: 'item', label: 'Elemento', options: props.items },
        { key: 'quantity', label: 'Cantidad', type: 'number', value: '1' },
        { key: 'renewal_months', label: 'Renovar cada (meses, opcional)', type: 'number' },
      ]}
      schema={addPositionPpeSchema}
      prepare={(values) => ({
        ...values,
        quantity: Number(values['quantity']),
        renewal_months: renewalOf(values['renewal_months']),
      })}
      run={(body, csrfToken) =>
        api.post('/v1/sst/position-ppe', { body, csrfToken, schema: sstCreatedResponseSchema })
      }
      submitLabel="Agregar"
      refresh={REFRESH}
    />
  );
}

function EditNeed({ need }: { readonly need: PositionPpe }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  return (
    <HrDialogForm
      allowed={canAll('sst.ppe.manage')}
      label="Cambiar"
      ariaLabel={`Cambiar ${need.item_label} del cargo ${need.position.name}`}
      title={`${need.item_label} · ${need.position.name}`}
      description="Cambie la cantidad o la renovación del elemento para este cargo."
      fields={[
        { key: 'quantity', label: 'Cantidad', type: 'number', value: String(need.quantity) },
        {
          key: 'renewal_months',
          label: 'Renovar cada (meses, opcional)',
          type: 'number',
          value: need.renewal_months === null ? '' : String(need.renewal_months),
        },
      ]}
      schema={updatePositionPpeSchema}
      prepare={(values) => ({
        quantity: Number(values['quantity']),
        renewal_months: renewalOf(values['renewal_months']),
      })}
      run={(body, csrfToken) =>
        api.patch(`/v1/sst/position-ppe/${need.id}`, { body, csrfToken, version: need.version })
      }
      submitLabel="Guardar"
      refresh={REFRESH}
    />
  );
}

function NeedRow({ need }: { readonly need: PositionPpe }): JSX.Element {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const renewal =
    need.renewal_months === null ? 'no se renueva' : `cada ${String(need.renewal_months)} meses`;
  return (
    <>
      <span>
        <strong>{need.position.name}</strong> · {need.item_label} × {String(need.quantity)} ·{' '}
        {renewal}
      </span>
      <span className="flex gap-2">
        <EditNeed need={need} />
        {canAll('sst.ppe.manage') ? (
          <HrActionButton
            label="Quitar"
            pendingLabel="Quitando…"
            ariaLabel={`Quitar ${need.item_label} del cargo ${need.position.name}`}
            run={(csrfToken) =>
              api.delete(`/v1/sst/position-ppe/${need.id}`, { csrfToken, version: need.version })
            }
            refresh={REFRESH}
          />
        ) : null}
      </span>
    </>
  );
}

function StatusRow({ item }: { readonly item: PpeStatus }): JSX.Element {
  const last =
    item.last_delivered_on === null
      ? ''
      : ` · última entrega ${formatDate(item.last_delivered_on)}`;
  return (
    <>
      <span>
        {item.item_label} × {String(item.quantity)}
        {last}
      </span>
      <Badge tone={STATE_TONE[item.state]}>{PPE_STATES[item.state]}</Badge>
    </>
  );
}

function EmployeeStatus(): JSX.Element {
  const employees = useSstEmployees();
  const [employee, setEmployee] = useState('');
  const query = useSstQuery(
    `/v1/sst/employees/${employee}/ppe-status`,
    ppeStatusListResponseSchema,
    employee !== '',
  );
  return (
    <div className="flex flex-col gap-3">
      <SelectField
        id="epp-colaborador"
        label="Ver lo que le falta a un colaborador"
        required={false}
        value={employee}
        options={[{ value: '', label: 'Elija un colaborador' }, ...employees]}
        onChange={(event) => {
          setEmployee(event.target.value);
        }}
      />
      {employee === '' ? null : (
        <QueryState query={query} loadingLabel="Consultando el estado">
          {({ data }) => (
            <HrList
              items={data}
              empty="Sus cargos no tienen elementos de protección definidos."
              keyOf={(item) => item.item}
              render={(item) => <StatusRow item={item} />}
            />
          )}
        </QueryState>
      )}
    </div>
  );
}

export function PositionPpeSection(props: {
  readonly items: readonly { value: string; label: string }[];
}): JSX.Element {
  const query = useSstQuery('/v1/sst/position-ppe', positionPpeListResponseSchema);
  return (
    <HrSection id="epp-cargo" title="Elementos de protección por cargo">
      <NewNeed items={props.items} />
      <QueryState query={query} loadingLabel="Cargando el EPP por cargo">
        {({ data }) => (
          <HrList
            items={data}
            empty="Aún no hay elementos definidos por cargo."
            keyOf={(need) => need.id}
            render={(need) => <NeedRow need={need} />}
          />
        )}
      </QueryState>
      <EmployeeStatus />
    </HrSection>
  );
}
