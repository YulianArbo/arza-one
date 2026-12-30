'use client';

import {
  assignPositionSchema,
  endPositionSchema,
  hrPositionListResponseSchema,
  POSITION_ASSIGNMENT_KIND,
  positionHistoryResponseSchema,
  type EmployeeDetail,
  type PositionAssignment,
  type PositionReview,
} from '@arza/contracts';
import { Badge, Button } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { usePermissions } from '../session/permissions';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from './hr-block';
import { HrForm } from './hr-form';
import { useHrAction, useHrQuery } from './hr-queries';
import { PositionFileRequirementsDialog } from './position-file-requirements';

// Cargos del colaborador con su historial (B51, E1). La ficha manda: el cargo principal vigente
// pasa a la cuenta y de él sale el jefe inmediato. Los adicionales no cambian quién aprueba.

function historyPath(employeeId: string): string {
  return `/v1/hr/employees/${employeeId}/positions`;
}

function periodOf(row: PositionAssignment): string {
  const from = `Desde el ${formatDate(row.starts_on)}`;
  return row.ends_on === null ? from : `${from} hasta el ${formatDate(row.ends_on)}`;
}

export function EmployeePositions({ record }: { readonly record: EmployeeDetail }): JSX.Element {
  const employeeId = record.employee.id;
  const query = useHrQuery(historyPath(employeeId), positionHistoryResponseSchema);
  const { can } = usePermissions();
  const manage = can('hr.employee.manage') && record.employee.status === 'active';
  return (
    <HrBlock
      id="positions"
      title="Cargos"
      action={<AssignPosition record={record} allowed={manage} />}
    >
      <HrNote>
        Del cargo principal sale el jefe inmediato que aprueba las solicitudes. Los cargos
        adicionales no cambian quién aprueba.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando cargos">
        {(history) => (
          <>
            {history.review === null ? null : (
              <PositionReviewNotice
                employeeId={employeeId}
                review={history.review}
                current={record.employee.position.name}
                allowed={manage}
              />
            )}
            <HrRows
              label="Cargos"
              items={history.data}
              empty="No hay cargos registrados en el historial."
              keyOf={(row) => row.id}
              rowOf={(row) => positionRow({ employeeId, row, manage })}
            />
          </>
        )}
      </QueryState>
    </HrBlock>
  );
}

function positionRow(props: {
  readonly employeeId: string;
  readonly row: PositionAssignment;
  readonly manage: boolean;
}): HrRow {
  const { row, manage } = props;
  return {
    title: row.position.name,
    detail: `${POSITION_ASSIGNMENT_KIND[row.kind]} · ${periodOf(row)}`,
    status: row.current ? <Badge tone="success">Vigente</Badge> : null,
    mark: String(row.version),
    content: (
      <>
        <p>Motivo: {row.reason}</p>
        {row.end_reason === null ? null : <p>Motivo de terminación: {row.end_reason}</p>}
        <RowActions>
          <EndPosition
            employeeId={props.employeeId}
            row={row}
            allowed={manage && row.kind === 'additional' && row.ends_on === null}
          />
          <PositionFileRequirementsDialog
            positionId={row.position.id}
            positionName={row.position.name}
            allowed={manage && row.current}
          />
        </RowActions>
      </>
    ),
  };
}

function PositionReviewNotice(props: {
  readonly employeeId: string;
  readonly review: PositionReview;
  readonly current: string;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  const confirm = useHrAction<undefined>((_, csrfToken) =>
    api.post(`/v1/hr/employees/${props.employeeId}/position-review/actions/confirm`, {
      body: {},
      csrfToken,
      version: props.review.version,
    }),
  );
  const accountPosition = props.review.account_position?.name ?? 'sin cargo';
  return (
    <div role="status" className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4">
      <p>
        Cargo por confirmar: la cuenta tenía «{accountPosition}» y la ficha «{props.current}». Rige
        el de la ficha. Confírmelo o asigne otro cargo principal.
      </p>
      {props.allowed ? (
        <Button
          type="button"
          variant="outline"
          pending={confirm.pending}
          failed={confirm.error !== null}
          disabled={confirm.pending}
          onClick={() => {
            confirm.execute(undefined);
          }}
        >
          Confirmar el cargo de la ficha
        </Button>
      ) : null}
      {confirm.error === null ? null : <FormError error={confirm.error} />}
      {confirm.dialog}
    </div>
  );
}

function AssignPosition(props: {
  readonly record: EmployeeDetail;
  readonly allowed: boolean;
}): JSX.Element | null {
  return (
    <NewRecord
      allowed={props.allowed}
      variant="outline"
      label="Asignar cargo"
      title="Asignar cargo"
      description="El cargo principal nuevo reemplaza al vigente desde la fecha de inicio."
    >
      {(close) => <AssignPositionForm record={props.record} onDone={close} />}
    </NewRecord>
  );
}

function AssignPositionForm(props: {
  readonly record: EmployeeDetail;
  readonly onDone: () => void;
}): JSX.Element {
  const api = useApiClient();
  const employee = props.record.employee;
  const positions = useHrQuery('/v1/hr/vacancies/positions', hrPositionListResponseSchema);
  return (
    <QueryState query={positions} loadingLabel="Cargando cargos">
      {({ data }) => (
        <HrForm
          fields={[
            {
              key: 'position_id',
              label: 'Cargo',
              options: data.map(({ id, name }) => ({ value: id, label: name })),
            },
            {
              key: 'kind',
              label: 'Tipo de cargo',
              options: Object.entries(POSITION_ASSIGNMENT_KIND).map(([value, label]) => ({
                value,
                label,
              })),
            },
            { key: 'starts_on', label: 'Fecha de inicio', type: 'date', value: bogotaToday() },
            { key: 'reason', label: 'Motivo' },
          ]}
          schema={assignPositionSchema}
          run={(body, csrfToken) =>
            api.post(historyPath(employee.id), { body, csrfToken, version: employee.version })
          }
          label="Asignar cargo"
          onDone={props.onDone}
        />
      )}
    </QueryState>
  );
}

function EndPosition(props: {
  readonly employeeId: string;
  readonly row: PositionAssignment;
  readonly allowed: boolean;
}): JSX.Element | null {
  const api = useApiClient();
  const path = `${historyPath(props.employeeId)}/${props.row.id}/actions/end`;
  return (
    <NewRecord
      allowed={props.allowed}
      variant="outline"
      label="Terminar cargo"
      title="Terminar cargo adicional"
      description={props.row.position.name}
    >
      {(close) => (
        <HrForm
          fields={[
            { key: 'ends_on', label: 'Fecha de terminación', type: 'date', value: bogotaToday() },
            { key: 'reason', label: 'Motivo' },
          ]}
          schema={endPositionSchema}
          run={(body, csrfToken) => api.post(path, { body, csrfToken, version: props.row.version })}
          label="Terminar cargo"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}
