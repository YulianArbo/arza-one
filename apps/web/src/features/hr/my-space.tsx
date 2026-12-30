'use client';

import { mySpaceResponseSchema, type MyEmployment } from '@arza/contracts';
import { Button, HighlightCard, PageHeader } from '@arza/ui';
import { Users } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { EmploymentCard } from './employment-card';
import { useHrQuery } from './hr-queries';
import { MyLeaves, MyOvertime } from './my-space-absences';
import { MyAudits, MyIndicators, MyQualityActions } from '../quality/my-quality';
import { MySst } from '../sst/my-sst';
import { MyCitations } from './my-discipline';
import { MyMemos } from './my-memos';
import { MyNovelties, MyReviews, MyTasks, MyTrainings } from './my-space-records';

// «Mi espacio» (B36, autoservicio del colaborador, ficha 17.13). Del salario solo se muestra la
// banda (decisión 11); el contrato firmado se descarga con un enlace temporal.

function VacationCard({ employment }: { readonly employment: MyEmployment }): JSX.Element {
  const vacation = employment.vacation;
  return (
    <HighlightCard title="Mis vacaciones">
      <p className="text-display font-semibold">{vacation.available.replace('.', ',')} días</p>
      <p>
        Disponibles hoy. Ganados: {vacation.accrued.replace('.', ',')} · Usados o solicitados:{' '}
        {String(vacation.used)} · {String(vacation.days_per_year)} días hábiles por año.
      </p>
      {employment.has_team ? (
        <Button asChild variant="outline" className="mt-auto self-start">
          <Link href="/app/mi-espacio/equipo">
            <Users aria-hidden="true" />
            Ir a Mi equipo
          </Link>
        </Button>
      ) : null}
    </HighlightCard>
  );
}

function Summary({ employment }: { readonly employment: MyEmployment }): JSX.Element {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <EmploymentCard employment={employment} />
      <VacationCard employment={employment} />
    </div>
  );
}

export function MySpace(): JSX.Element {
  const query = useHrQuery('/v1/hr/me', mySpaceResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Mi espacio" description="Sus datos laborales, solicitudes y tareas." />
      <QueryState query={query} loadingLabel="Cargando su información">
        {({ employment }) =>
          employment === null ? (
            <p>Su cuenta aún no está vinculada como colaborador. Consulte con Talento humano.</p>
          ) : (
            <>
              <Summary employment={employment} />
              <MySst />
              <MyQualityActions />
              <MyAudits />
              <MyIndicators />
              <MyCitations />
              <MyMemos />
              <MyTasks />
              <MyLeaves />
              <MyOvertime />
              <MyReviews />
              <MyTrainings />
              <MyNovelties />
            </>
          )
        }
      </QueryState>
    </div>
  );
}
