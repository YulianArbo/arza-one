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
import { Badge } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { EMPLOYEE_PATH, EmployeeSearchBox } from './employee-search-box';
import { EMPLOYEE_TONE, HrBlock, HrRows, RowActions } from './hr-block';
import { useHrQuery } from './hr-queries';
import { CandidateActions, NewCandidate } from './candidate-forms';
import { hasCandidateActions } from './candidate-retention';
import { CloseVacancy, NewVacancy } from './vacancy-forms';
import { PositionReviews } from './position-reviews';
import { RegisterEmployee } from './register-employee';

/** Portada de Talento y SST (B22B, boceto 12): selección arriba y colaboradores debajo. */
export function HrHome(): JSX.Element {
  const { can } = usePermissions();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Talento y SST"
        description="Pase de las vacantes abiertas a la selección y la activación del expediente laboral."
        action={<ReportExport report="staff" />}
      />
      <div className="grid items-start gap-x-5 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        {can('hr.vacancy.manage') ? <Vacancies /> : null}
        {can('hr.candidate.manage') ? <Candidates /> : null}
      </div>
      {can('hr.employee.read') ? <Employees /> : null}
    </div>
  );
}

const VACANCY_TONE = { open: 'info', closed: 'success', cancelled: 'neutral' } as const;

function Vacancies(): JSX.Element {
  const query = useHrQuery('/v1/hr/vacancies', vacancyListResponseSchema);
  return (
    <HrBlock id="vacantes" title="Vacantes" action={<NewVacancy />}>
      <QueryState query={query} loadingLabel="Cargando vacantes">
        {({ data }) => (
          <HrRows
            label="Vacantes"
            items={data}
            empty="No hay vacantes registradas."
            keyOf={(vacancy) => vacancy.id}
            rowOf={(vacancy) => ({
              code: vacancy.code,
              title: vacancy.position.name,
              detail: formatDate(vacancy.opened_on),
              status: (
                <Badge tone={VACANCY_TONE[vacancy.status]}>{VACANCY_STATUS[vacancy.status]}</Badge>
              ),
              mark: vacancy.status,
              content:
                vacancy.status === 'open' ? (
                  <RowActions>
                    <CloseVacancy vacancy={vacancy} />
                  </RowActions>
                ) : null,
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

const STAGE_TONE = {
  applied: 'info',
  shortlisted: 'info',
  evaluating: 'info',
  selected: 'warning',
  hired: 'success',
  discarded: 'neutral',
} as const;

function Candidates(): JSX.Element {
  const query = useHrQuery('/v1/hr/candidates', candidateListResponseSchema);
  return (
    <HrBlock id="candidaturas" title="Candidaturas" action={<NewCandidate />}>
      <QueryState query={query} loadingLabel="Cargando candidaturas">
        {({ data }) => (
          <HrRows
            label="Candidaturas"
            items={data}
            empty="No hay candidaturas registradas."
            keyOf={(candidate) => candidate.id}
            rowOf={(candidate) => ({
              title: candidate.name,
              detail:
                candidate.retention_until === null
                  ? candidate.vacancy.position
                  : `${candidate.vacancy.position} · Eliminación prevista ${formatDate(candidate.retention_until)}`,
              status: (
                <Badge tone={STAGE_TONE[candidate.stage]}>
                  {CANDIDATE_STAGES[candidate.stage]}
                </Badge>
              ),
              mark: candidate.stage,
              content: hasCandidateActions(candidate) ? (
                <CandidateActions candidate={candidate} />
              ) : null,
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

/**
 * La API entrega la planta a la Dirección, las vinculaciones pendientes a Talento Humano y su
 * propia ficha a los demás (B52). Las otras fichas se buscan una a una.
 */
function Employees(): JSX.Element {
  const { can, canAll } = usePermissions();
  const query = useHrQuery('/v1/hr/employees', employeeListResponseSchema);
  const searches = canAll('hr.employee.read');
  const pendingOnly = !canAll('hr.employee.list') && can('hr.employee.manage');
  return (
    <HrBlock id="colaboradores" title={searches ? 'Colaboradores' : 'Mi ficha'}>
      {searches ? <EmployeeSearchBox action={<RegisterEmployee />} /> : <RegisterEmployee />}
      <PositionReviews />
      {pendingOnly ? <h3 className="text-base font-semibold">Vinculaciones pendientes</h3> : null}
      <QueryState query={query} loadingLabel="Cargando colaboradores">
        {({ data }) => <EmployeeRows employees={data} />}
      </QueryState>
    </HrBlock>
  );
}

function EmployeeRows({ employees }: { readonly employees: readonly Employee[] }): JSX.Element {
  return (
    <HrRows
      label="Fichas"
      items={employees}
      empty="No hay fichas para mostrar."
      keyOf={(employee) => employee.id}
      rowOf={(employee) => ({
        title: (
          <Link className="underline" href={`${EMPLOYEE_PATH}/${employee.id}`}>
            {employee.name}
          </Link>
        ),
        detail: employee.position.name,
        status: (
          <Badge tone={EMPLOYEE_TONE[employee.status]}>{EMPLOYEE_STATUS[employee.status]}</Badge>
        ),
      })}
    />
  );
}
