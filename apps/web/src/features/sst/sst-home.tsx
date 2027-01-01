'use client';

import {
  breakSummarySchema,
  STANDARD_RATINGS,
  sstIncidentListResponseSchema,
  standardsScoreSchema,
  workPlanResponseSchema,
  type BreakSummary,
} from '@arza/contracts';
import { PageHeader, StatCard } from '@arza/ui';
import type { JSX } from 'react';

import { percentText } from '../breaks/sst-breaks-control';
import { currentYear } from './sst-options';
import { useSstQuery } from './sst-queries';
import { points } from './sst-standards';

// Portada de Seguridad y salud en el trabajo (B37): lo abierto, el cumplimiento del plan y el
// puntaje de estándares mínimos. Las partes del SG-SST están en el menú lateral.

function useIndicators(year: number) {
  const incidents = useSstQuery('/v1/sst/incidents', sstIncidentListResponseSchema);
  const plan = useSstQuery(`/v1/sst/work-plan?year=${String(year)}`, workPlanResponseSchema);
  const scorePath = `/v1/sst/standards-assessments/${String(year)}/score`;
  const score = useSstQuery(scorePath, standardsScoreSchema);
  const breaks = useSstQuery('/v1/sst/breaks/summary', breakSummarySchema);
  const open = incidents.data?.data.filter((item) => item.status !== 'closed') ?? [];
  const pendingArl = open.filter((i) => i.kind === 'accident' && i.arl_reported_on === null);
  return { incidents, plan, score, breaks, open, pendingArl };
}

function breaksNote({ program, month }: BreakSummary): string {
  if (program === null) return 'Sin programa vigente';
  return `${String(month.done)} de ${String(month.programmed)} pausas programadas`;
}

function Indicators(): JSX.Element {
  const year = currentYear();
  const { incidents, plan, score, breaks, open, pendingArl } = useIndicators(year);
  const wait = (ready: boolean, value: string) => (ready ? value : '…');
  const overdue = pendingArl.some((item) => item.arl_overdue);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard
        label="Incidentes abiertos"
        value={wait(incidents.isSuccess, String(open.length))}
      />
      <StatCard
        label="Accidentes por reportar a la ARL"
        value={wait(incidents.isSuccess, String(pendingArl.length))}
        note={overdue ? 'Hay plazos vencidos' : 'Plazo: 2 días hábiles'}
      />
      <StatCard
        label={`Plan ${String(year)} a la fecha`}
        value={wait(plan.isSuccess, `${String(plan.data?.compliance.to_date_percent ?? 0)} %`)}
        note={`Del año: ${String(plan.data?.compliance.year_percent ?? 0)} %`}
      />
      <StatCard
        label="Estándares mínimos"
        value={wait(score.isSuccess, points(score.data?.score ?? 0))}
        note={score.data === undefined ? undefined : STANDARD_RATINGS[score.data.rating]}
      />
      <StatCard
        label="Pausas activas del mes"
        value={wait(breaks.isSuccess, percentText(breaks.data?.month.percent ?? null))}
        note={breaks.data === undefined ? undefined : breaksNote(breaks.data)}
      />
    </div>
  );
}

export function SstHome(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Seguridad y salud en el trabajo"
        description="Ejecute y evidencie el SG-SST. Nunca se registran diagnósticos."
      />
      <Indicators />
    </div>
  );
}
