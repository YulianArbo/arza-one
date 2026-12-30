'use client';

import {
  LEAVE_STATUS,
  OVERTIME_KINDS,
  OVERTIME_STATUS,
  hrCreatedResponseSchema,
  leaveRequestListResponseSchema,
  leaveTypeListResponseSchema,
  overtimeListResponseSchema,
  registerLeaveSchema,
  type LeaveRequest,
} from '@arza/contracts';
import { Badge, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { SupportButton } from '../files/support-button';
import { usePermissions } from '../session/permissions';
import { HrBlock, HrRows, RowActions, type HrRow } from './hr-block';
import { HrDialogForm, orNull } from './hr-dialog';
import { useHrQuery } from './hr-queries';

// Permisos, vacaciones y horas extras de toda la empresa (B36), para Talento humano y la Dirección.
// Talento humano registra a nombre de un colaborador las incapacidades, las licencias con soporte y
// las vacaciones anticipadas; quedan aprobadas al registrarse (decisiones 3 y 4).

function RegisterLeave(): JSX.Element {
  const api = useApiClient();
  const types = useHrQuery('/v1/hr/leave-types', leaveTypeListResponseSchema);
  return (
    <HrDialogForm
      allowed
      label="Registrar ausencia"
      title="Registrar una ausencia a nombre de un colaborador"
      description="Incapacidades (sin diagnóstico), licencias con soporte o vacaciones anticipadas. Queda aprobada y llega a nómina."
      fields={[
        { key: 'employee_id', label: 'Colaborador', type: 'employee' },
        {
          key: 'type',
          label: 'Tipo',
          options: (types.data?.data ?? []).map(({ code, label }) => ({ value: code, label })),
        },
        { key: 'starts_on', label: 'Desde', type: 'date', value: bogotaToday() },
        { key: 'ends_on', label: 'Hasta', type: 'date', value: bogotaToday() },
        { key: 'note', label: 'Observación (opcional)' },
      ]}
      attachment={{ key: 'support_file_id', label: 'Soporte (opcional): PDF o imagen' }}
      schema={registerLeaveSchema}
      prepare={(values) => ({ ...values, note: orNull(values['note']) })}
      run={(body, csrfToken, key) =>
        api.post('/v1/hr/leave-requests', {
          body,
          csrfToken,
          schema: hrCreatedResponseSchema,
          idempotencyKey: key,
        })
      }
      submitLabel="Registrar"
    />
  );
}

const LEAVE_TONE = {
  requested: 'warning',
  approved: 'success',
  rejected: 'destructive',
  cancelled: 'neutral',
  taken: 'success',
} as const;

function leaveRow(leave: LeaveRequest): HrRow {
  return {
    title: leave.employee.name,
    detail: `${leave.type_label} · ${formatDate(leave.starts_on)} a ${formatDate(leave.ends_on)} (${String(leave.days)} días)`,
    status: <Badge tone={LEAVE_TONE[leave.status]}>{LEAVE_STATUS[leave.status]}</Badge>,
    mark: leave.status,
    content:
      leave.approver === null && leave.support_file_id === null ? null : (
        <>
          {leave.approver === null ? null : <p>Decide {leave.approver.name}</p>}
          <RowActions>
            {leave.support_file_id === null ? null : (
              <SupportButton
                path={`/v1/hr/leave-requests/${leave.id}/support`}
                context={`Ausencia de ${leave.employee.name}`}
              />
            )}
          </RowActions>
        </>
      ),
  };
}

function Leaves(): JSX.Element {
  const query = useHrQuery('/v1/hr/leave-requests', leaveRequestListResponseSchema);
  const { can } = usePermissions();
  return (
    <HrBlock
      id="ausencias"
      title="Ausencias de la empresa"
      action={can('hr.employee.manage') ? <RegisterLeave /> : null}
    >
      <QueryState query={query} loadingLabel="Cargando ausencias">
        {({ data }) => (
          <HrRows
            label="Ausencias de la empresa"
            items={data}
            empty="No hay ausencias registradas."
            keyOf={(leave) => leave.id}
            rowOf={leaveRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

const OVERTIME_TONE = {
  requested: 'warning',
  authorized: 'info',
  rejected: 'destructive',
  reported: 'success',
  cancelled: 'neutral',
} as const;

function OvertimeAll(): JSX.Element {
  const query = useHrQuery('/v1/hr/overtime', overtimeListResponseSchema);
  return (
    <HrBlock id="horas-extras" title="Horas extras de la empresa">
      <QueryState query={query} loadingLabel="Cargando horas extras">
        {({ data }) => (
          <HrRows
            label="Horas extras de la empresa"
            items={data}
            empty="No hay horas extras registradas."
            keyOf={(item) => item.id}
            rowOf={(item) => ({
              title: item.employee.name,
              detail: `${formatDate(item.work_date)} · ${OVERTIME_KINDS[item.kind]} · ${String(item.reported_hours ?? item.hours)} h`,
              status: (
                <Badge tone={OVERTIME_TONE[item.status]}>{OVERTIME_STATUS[item.status]}</Badge>
              ),
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

export function AbsencesAdmin(): JSX.Element {
  const { can } = usePermissions();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Permisos, vacaciones y horas extras"
        description="Las decide el jefe inmediato de cada persona desde «Mi equipo»."
      />
      {can('hr.leave.approve') ? <Leaves /> : null}
      {can('hr.overtime.authorize') ? <OvertimeAll /> : null}
    </div>
  );
}
