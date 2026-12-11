'use client';

import {
  employeeDetailResponseSchema,
  EMPLOYEE_STATUS,
  type EmployeeDetail,
  type EmployeeStatus,
} from '@arza/contracts';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
import { CompleteTask } from './employee-checklists';
import { EmployeeAmendments } from './employee-amendments';
import { EmployeeContract } from './employee-contract';
import { EmployeeCertificates } from './employee-certificates';
import { EmployeeChanges } from './employee-changes';
import { EmployeeFileSection } from './employee-file';
import { EmployeePhoto } from './employee-photo';
import { EmployeePositions } from './employee-positions';
import { EmployeeSite } from './employee-site';
import { useHrQuery } from './hr-queries';

/** Fichas que reciben certificado laboral: las activas y, en pasado, las retiradas (B51, E5.1). */
const CERTIFIED: ReadonlySet<EmployeeStatus> = new Set(['active', 'terminated']);

export function EmployeePanel({ id }: { readonly id: string }): JSX.Element {
  const query = useHrQuery(`/v1/hr/employees/${id}`, employeeDetailResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando ficha laboral">
      {(record) => <Record record={record} />}
    </QueryState>
  );
}

function Record({ record }: { readonly record: EmployeeDetail }): JSX.Element {
  const employee = record.employee;
  const { can, canAll } = usePermissions();
  const canManage = can('hr.employee.manage');
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={employee.name}
        description={`${employee.position.name} · ${EMPLOYEE_STATUS[employee.status]}`}
      />
      <p>
        Fecha de ingreso {formatDate(employee.hire_date)}
        {record.email === null ? null : ` · ${record.email}`}
      </p>
      <EmployeePhoto employee={employee} editable={canManage} />
      <EmployeeSite employee={employee} editable={canManage && employee.status !== 'terminated'} />
      {record.contract === null ? null : (
        <EmployeeContract record={record} contract={record.contract} />
      )}
      {record.contract === null || employee.status === 'pending' ? null : (
        <EmployeeAmendments record={record} />
      )}
      {employee.status === 'pending' ? null : <EmployeePositions record={record} />}
      <EmployeeFileSection
        record={record}
        rights={{
          manage: canManage && canAll('hr.file.read'),
          withdraw: canAll('hr.file.withdraw'),
        }}
      />
      {canManage && canAll('hr.file.read') && employee.status === 'active' ? (
        <EmployeeChanges employeeId={employee.id} />
      ) : null}
      {canManage && canAll('hr.file.read') && CERTIFIED.has(employee.status) ? (
        <EmployeeCertificates employeeId={employee.id} retired={employee.status === 'terminated'} />
      ) : null}
      <Onboarding record={record} allowed={canManage} />
    </div>
  );
}

function Onboarding(props: {
  readonly record: EmployeeDetail;
  readonly allowed: boolean;
}): JSX.Element | null {
  if (props.record.onboarding.length === 0) return null;
  return (
    <section aria-labelledby="onboarding-title" className="space-y-3">
      <h2 id="onboarding-title" className="text-lg font-semibold">
        Inducción
      </h2>
      <ul className="divide-y rounded-md border">
        {props.record.onboarding.map((task) => (
          <li key={task.id} className="p-3">
            <strong>{task.title}</strong>
            <p className="text-sm">
              {task.done_on === null
                ? `Pendiente · vence ${formatDate(task.due_on)}`
                : `Realizada el ${formatDate(task.done_on)}`}
              {task.responsible === null ? null : ` · Responsable: ${task.responsible.name}`}
            </p>
            <CompleteTask task={task} allowed={props.allowed} />
          </li>
        ))}
      </ul>
    </section>
  );
}
