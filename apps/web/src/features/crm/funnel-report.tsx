'use client';

import type { FunnelReport, FunnelRow } from '@arza/contracts';
import { Badge, Button, EmptyState, FactList, FormField, type Fact } from '@arza/ui';
import { ChartNoAxesColumn } from 'lucide-react';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { formatPercent, formatPesos, OPPORTUNITY_STAGES, STAGE_TONES } from './labels';
import { useFunnel } from './queries';

// Informe del embudo, RE-COM-001 Registro de Oportunidades (B22): totales, etapas, motivos de
// pérdida y el registro, de las oportunidades creadas en el periodo. Se descarga en CSV.

interface Period {
  readonly from: string;
  readonly to: string;
}

const STATUS_LABELS: Readonly<Record<FunnelRow['status'], string>> = {
  open: 'Abierta',
  won: 'Ganada',
  lost: 'Perdida',
};

function PeriodFilter(props: { readonly onApply: (period: Period) => void }): JSX.Element {
  const [period, setPeriod] = useState<Period>({ from: '', to: '' });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    props.onApply(period);
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[12rem_12rem_auto] sm:items-end">
      <FormField
        id="informe-desde"
        label="Creadas desde"
        required={false}
        type="date"
        value={period.from}
        onChange={(event) => {
          setPeriod({ ...period, from: event.target.value });
        }}
      />
      <FormField
        id="informe-hasta"
        label="Hasta"
        required={false}
        type="date"
        value={period.to}
        onChange={(event) => {
          setPeriod({ ...period, to: event.target.value });
        }}
      />
      <Button type="submit" variant="outline">
        Ver
      </Button>
    </form>
  );
}

function Totals({ report }: { readonly report: FunnelReport }): JSX.Element {
  const { totals } = report;
  const tiles = [
    ['Abiertas', `${String(totals.open_count)} · ${formatPesos(totals.open_value)}`],
    ['Valor ponderado', formatPesos(totals.weighted_value)],
    ['Ganadas', `${String(totals.won_count)} · ${formatPesos(totals.won_value)}`],
    ['Perdidas', `${String(totals.lost_count)} · ${formatPesos(totals.lost_value)}`],
    ['Tasa de cierre', formatPercent(totals.win_rate)],
    [
      'Prospectos convertidos',
      `${String(totals.converted_leads)} de ${String(totals.leads_count)} (${formatPercent(totals.lead_conversion_rate)})`,
    ],
  ] as const;
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map(([term, value]) => (
        <div key={term} className="arza-highlight rounded-xl border bg-card p-4">
          <dt className="text-xs text-muted-foreground">{term}</dt>
          <dd className="text-lg font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Cifras de una fila, alineadas en la tabla. */
function figures(keys: readonly string[], values: readonly string[]): readonly ReactNode[] {
  return values.map((value, index) => (
    <span key={keys[index]} className="tabular-nums">
      {value}
    </span>
  ));
}

function factsFrom(labels: readonly string[], values: readonly string[]): readonly Fact[] {
  return labels.map((label, index) => ({ label, value: values[index] }));
}

type StageTotal = FunnelReport['stages'][number];

function stageValues(stage: StageTotal): readonly string[] {
  return [String(stage.count), formatPesos(stage.value), formatPesos(stage.weighted_value)];
}

const STAGE_VALUES = ['Cantidad', 'Valor', 'Valor ponderado'];

function Stages({ report }: { readonly report: FunnelReport }): JSX.Element {
  return (
    <HrBlock id="por-etapa" title="Por etapa">
      <RecordTable
        label="Oportunidades por etapa"
        headers={['Etapa', ...STAGE_VALUES]}
        items={report.stages}
        keyOf={(stage) => stage.stage}
        cellsOf={(stage) => [stage.label, ...figures(STAGE_VALUES, stageValues(stage))]}
        rowOf={(stage) => ({
          title: stage.label,
          detail: `${String(stage.count)} · ${formatPesos(stage.value)}`,
          content: <FactList facts={factsFrom(STAGE_VALUES, stageValues(stage))} />,
        })}
      />
      {report.lost_reasons.length === 0 ? null : (
        <p>
          Motivos de pérdida:{' '}
          {report.lost_reasons
            .map((reason) => `${reason.label} (${String(reason.count)})`)
            .join(', ')}
        </p>
      )}
    </HrBlock>
  );
}

const ROW_HEADERS = [
  'Código',
  'Creada',
  'Cliente',
  'Oportunidad',
  'Etapa',
  'Valor',
  'Prob.',
  'Ponderado',
  'Cierre',
  'Responsable',
  'Estado',
];

function statusOf(row: FunnelRow): string {
  return `${STATUS_LABELS[row.status]}${row.lost_reason === null ? '' : ` · ${row.lost_reason}`}`;
}

function StageBadge({ row }: { readonly row: FunnelRow }): JSX.Element {
  return <Badge tone={STAGE_TONES[row.stage]}>{OPPORTUNITY_STAGES[row.stage]}</Badge>;
}

const MONEY_LABELS = ['Valor', 'Prob.', 'Ponderado'];

function moneyOf(row: FunnelRow): readonly string[] {
  return [
    formatPesos(row.estimated_value),
    `${String(row.probability)} %`,
    formatPesos(row.weighted_value),
  ];
}

function reportCells(row: FunnelRow): readonly ReactNode[] {
  return [
    row.code,
    formatDate(row.created_on),
    row.client,
    row.title,
    <StageBadge key="etapa" row={row} />,
    ...figures(MONEY_LABELS, moneyOf(row)),
    formatDate(row.expected_close),
    row.owner ?? '—',
    statusOf(row),
  ];
}

/** La misma oportunidad en el celular. */
function reportRow(row: FunnelRow): HrRow {
  return {
    code: row.code,
    title: row.title,
    detail: row.client,
    status: <StageBadge row={row} />,
    content: (
      <FactList
        facts={[
          { label: 'Creada', value: formatDate(row.created_on) },
          ...factsFrom(MONEY_LABELS, moneyOf(row)),
          { label: 'Cierre', value: formatDate(row.expected_close) },
          { label: 'Responsable', value: row.owner ?? '—' },
          { label: 'Estado', value: statusOf(row) },
        ]}
      />
    ),
  };
}

function Rows({ rows }: { readonly rows: readonly FunnelRow[] }): JSX.Element {
  return (
    <RecordTable
      label="Registro de oportunidades RE-COM-001"
      headers={ROW_HEADERS}
      items={rows}
      keyOf={(row) => row.code}
      cellsOf={reportCells}
      rowOf={reportRow}
    />
  );
}

/** Las fechas puestas en la pantalla, sin las vacías. */
function dates(period: Period): Record<string, string> {
  return Object.fromEntries(Object.entries(period).filter(([, value]) => value !== ''));
}

export function FunnelReportPanel(): JSX.Element {
  const [period, setPeriod] = useState<Period>({ from: '', to: '' });
  const query = useFunnel({ from: period.from, to: period.to });
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PeriodFilter onApply={setPeriod} />
        <ReportExport report="opportunities" screenFilters={dates(period)} />
      </div>
      <QueryState query={query} loadingLabel="Calculando el informe">
        {(report) =>
          report.rows.length === 0 ? (
            <EmptyState
              icon={<ChartNoAxesColumn />}
              title="No hay oportunidades en el periodo"
              description="Cambie las fechas o registre oportunidades en el embudo."
            />
          ) : (
            <>
              <Totals report={report} />
              <Stages report={report} />
              <Rows rows={report.rows} />
            </>
          )
        }
      </QueryState>
    </div>
  );
}
