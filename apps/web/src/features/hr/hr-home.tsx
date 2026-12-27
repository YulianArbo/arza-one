'use client';

import {
  CANDIDATE_STAGES,
  EMPLOYEE_STATUS,
  VACANCY_STATUS,
  candidateListResponseSchema,
  employeeListResponseSchema,
  vacancyListResponseSchema,
  type Employee,
} from '@arza/contracts';
import { HighlightCard } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { EMPLOYEE_PATH } from './employee-finder';
import { useHrQuery } from './hr-queries';
import { CandidateActions, NewCandidate } from './candidate-forms';
import { CloseVacancy, NewVacancy } from './vacancy-forms';
import { PositionReviews } from './position-reviews';
import { RegisterEmployee } from './register-employee';

/** Portada de Talento y SST (B22B, boceto 12): selección arriba y colaboradores debajo. */
export function HrHome(): JSX.Element {
  const { can } = usePermissions();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Talento y SST"
        description="Pase de las vacantes abiertas a la selección y la activación del expediente laboral."
        action={<ReportExport report="staff" />}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        {can('hr.vacancy.manage') ? <Vacancies /> : null}
        {can('hr.candidate.manage') ? <Candidates /> : null}
      </div>
      {can('hr.employee.read') ? <Employees /> : null}
    </div>
  );
}

function Vacancies(): JSX.Element {
  const query = useHrQuery('/v1/hr/vacancies', vacancyListResponseSchema);
  return (
    <HighlightCard title="Vacantes">
      <NewVacancy />
      <QueryState query={query} loadingLabel="Cargando vacantes">
        {({ data }) =>
          data.length === 0 ? (
            <p>No hay vacantes registradas.</p>
          ) : (
            <ul className="divide-y">
              {data.map((vacancy) => (
                <li key={vacancy.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <span>
                    <strong>{vacancy.position.name}</strong> · {vacancy.code}
                  </span>
                  <span>
                    {VACANCY_STATUS[vacancy.status]} · {formatDate(vacancy.opened_on)}
                  </span>
                  <CloseVacancy vacancy={vacancy} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </HighlightCard>
  );
}

function Candidates(): JSX.Element {
  const query = useHrQuery('/v1/hr/candidates', candidateListResponseSchema);
  return (
    <HighlightCard title="Candidaturas">
      <NewCandidate />
      <QueryState query={query} loadingLabel="Cargando candidaturas">
        {({ data }) =>
          data.length === 0 ? (
            <p>No hay candidaturas registradas.</p>
          ) : (
            <ul className="divide-y">
              {data.map((candidate) => (
                <li key={candidate.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <span>
                    <strong>{candidate.name}</strong> · {candidate.vacancy.position}
                  </span>
                  <CandidateActions candidate={candidate} />
                  <span>
                    {CANDIDATE_STAGES[candidate.stage]}
                    {candidate.retention_until === null
                      ? null
                      : ` · Eliminación prevista ${formatDate(candidate.retention_until)}`}
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </HighlightCard>
  );
}

/**
 * La API entrega la planta a la Dirección, las vinculaciones pendientes a Talento Humano y su
 * propia ficha a los demás (B52). Las otras fichas se buscan una a una.
 */
function Employees(): JSX.Element {
  const { can, canAll } = usePermissions();
  const query = useHrQuery('/v1/hr/employees', employeeListResponseSchema);
  const title = canAll('hr.employee.list')
    ? 'Colaboradores'
    : can('hr.employee.manage')
      ? 'Vinculaciones pendientes'
      : 'Mi ficha';
  return (
    <HighlightCard title={title}>
      {canAll('hr.employee.read') ? (
        <p>
          Para abrir otra ficha,{' '}
          <Link className="font-semibold underline" href={EMPLOYEE_PATH}>
            busque al colaborador
          </Link>
          .
        </p>
      ) : null}
      <RegisterEmployee />
      <PositionReviews />
      <QueryState query={query} loadingLabel="Cargando colaboradores">
        {({ data }) => <EmployeeRows employees={data} />}
      </QueryState>
    </HighlightCard>
  );
}

function EmployeeRows({ employees }: { readonly employees: readonly Employee[] }): JSX.Element {
  if (employees.length === 0) return <p>No hay fichas para mostrar.</p>;
  return (
    <ul className="divide-y">
      {employees.map((employee) => (
        <li key={employee.id} className="flex flex-wrap justify-between gap-2 py-3">
          <Link className="font-semibold underline" href={`${EMPLOYEE_PATH}/${employee.id}`}>
            {employee.name}
          </Link>
          <span>
            {employee.position.name} · {EMPLOYEE_STATUS[employee.status]}
          </span>
        </li>
      ))}
    </ul>
  );
}
