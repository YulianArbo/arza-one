'use client';

import {
  INDICATOR_TRENDS,
  SCORECARD_STATUSES,
  scorecardResponseSchema,
  scorecardStatusSchema,
  type ScorecardObjective,
  type ScorecardStatus,
} from '@arza/contracts';
import { Badge, DonutChart, HighlightCard } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

import { plainRow, RecordTable } from '../../components/record-table';
import { QueryState } from '../administration/query-state';
import { HrBlock } from '../hr/hr-block';
import { shownValue } from '../quality/quality-indicators';
import { useDirectionQuery } from './direction-queries';

// Cuadro de mando integral (B46, decisiones 4 y 5): los objetivos del plan estratégico por
// perspectiva, con sus indicadores, el último resultado y si cumplen. Calidad registra los
// objetivos y les asigna indicadores.

const STATUS_TONE: Readonly<
  Record<ScorecardStatus, 'success' | 'warning' | 'destructive' | 'neutral'>
> = {
  meets: 'success',
  partial: 'warning',
  fails: 'destructive',
  no_data: 'neutral',
};

const INDICATOR_HEADERS = ['Indicador', 'Proceso', 'Meta', 'Último resultado', 'Tendencia'];

type ScorecardIndicator = ScorecardObjective['indicators'][number];

function indicatorCells(item: ScorecardIndicator): ReactNode[] {
  return [
    <span key="name">
      <strong>{item.code}</strong> · {item.name}
    </span>,
    item.process,
    shownValue(item.target, item.unit),
    <span key="value" className="flex flex-wrap items-center gap-2">
      {item.value === null
        ? 'Sin medición'
        : `${shownValue(item.value, item.unit)} · ${item.period ?? ''}`}
      {item.meets === null ? null : (
        <Badge tone={item.meets ? 'success' : 'destructive'}>
          {item.meets ? 'Cumple' : 'No cumple'}
        </Badge>
      )}
    </span>,
    item.trend === null ? '—' : INDICATOR_TRENDS[item.trend],
  ];
}

function ObjectiveTable({ objective }: { readonly objective: ScorecardObjective }): JSX.Element {
  if (objective.indicators.length === 0) {
    return <p className="text-sm text-muted-foreground">Aún no tiene indicadores asignados.</p>;
  }
  return (
    <RecordTable
      label={`Indicadores de ${objective.code}`}
      headers={INDICATOR_HEADERS}
      items={objective.indicators}
      keyOf={(item) => item.id}
      cellsOf={indicatorCells}
      rowOf={(item) => plainRow(INDICATOR_HEADERS, indicatorCells(item))}
    />
  );
}

function ObjectiveCard({ objective }: { readonly objective: ScorecardObjective }): JSX.Element {
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">
          {objective.code} · {objective.name}
        </h3>
        <Badge tone={STATUS_TONE[objective.status]}>{SCORECARD_STATUSES[objective.status]}</Badge>
      </div>
      <ObjectiveTable objective={objective} />
    </section>
  );
}

const DONUT_TONE = {
  meets: 'success',
  partial: 'warning',
  fails: 'destructive',
  no_data: 'muted',
} as const;

/** Cuántos objetivos cumplen, cumplen en parte o no cumplen. */
function StatusChart({
  objectives,
}: {
  readonly objectives: readonly ScorecardObjective[];
}): JSX.Element | null {
  if (objectives.length === 0) return null;
  return (
    <HighlightCard title="Estado de los objetivos">
      <div className="max-w-xl">
        <DonutChart
          title="Estado de los objetivos"
          summary={{
            value: String(objectives.length),
            label: objectives.length === 1 ? 'objetivo' : 'objetivos',
          }}
          items={scorecardStatusSchema.options.map((status) => ({
            label: SCORECARD_STATUSES[status],
            value: objectives.filter((item) => item.status === status).length,
            tone: DONUT_TONE[status],
          }))}
        />
      </div>
    </HighlightCard>
  );
}

/** El cuadro de mando con sus cuatro perspectivas. */
export function Scorecard(): JSX.Element {
  const query = useDirectionQuery('/v1/dashboards/scorecard/data', scorecardResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando el cuadro de mando">
      {(data) => (
        <div className="flex flex-col gap-6">
          {data.scope === 'own' ? (
            <p className="text-sm text-muted-foreground">
              Ve los objetivos que miden los procesos de su cargo.
            </p>
          ) : null}
          <StatusChart objectives={data.perspectives.flatMap((group) => group.objectives)} />
          {data.perspectives.map((group) => (
            <HrBlock
              key={group.perspective}
              id={`perspectiva-${group.perspective}`}
              title={group.label}
            >
              {group.objectives.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin objetivos en esta perspectiva.</p>
              ) : (
                group.objectives.map((objective) => (
                  <ObjectiveCard key={objective.id} objective={objective} />
                ))
              )}
            </HrBlock>
          ))}
        </div>
      )}
    </QueryState>
  );
}
