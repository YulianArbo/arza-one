'use client';

import type { OrgUnit, Position } from '@arza/contracts';
import { SectionTabs } from '@arza/ui';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { OrgChart } from './org-chart';
import { OrgChartDiagram } from './org-chart-diagram';
import { useOrgChart, useOrgCharts } from './org-chart-queries';

// Organigrama DC-SGC-001 (B49, E4): una pestaña por vista (la general y una por gerencia). Mientras
// no se haya cargado el diagrama oficial se ve la lista de cargos por jefe directo, como antes.

function ChartView({ id }: { readonly id: string }): JSX.Element {
  const chart = useOrgChart(id);
  return (
    <QueryState query={chart} loadingLabel="Cargando el organigrama">
      {(data) => <OrgChartDiagram key={`${data.id}-${String(data.version)}`} chart={data} />}
    </QueryState>
  );
}

export function OrgChartsSection(props: {
  readonly positions: readonly Position[];
  readonly units: readonly OrgUnit[];
}): JSX.Element {
  const charts = useOrgCharts();
  return (
    <QueryState query={charts} loadingLabel="Cargando las vistas del organigrama">
      {({ data }) =>
        data.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              El diagrama oficial todavía no está cargado. Mientras tanto, estos son los cargos por
              jefe directo; la estructura inicial es provisional hasta cargar el DC-SGC-001.
            </p>
            <OrgChart positions={props.positions} units={props.units} />
          </div>
        ) : (
          <SectionTabs
            label="Vistas del organigrama"
            tabs={data.map((chart) => ({
              id: chart.key,
              label: chart.title,
              content: () => <ChartView id={chart.id} />,
            }))}
          />
        )
      }
    </QueryState>
  );
}
