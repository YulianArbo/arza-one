'use client';

import {
  REPORTS,
  exportBatchListResponseSchema,
  financePeriodListResponseSchema,
  type ExportBatch,
  type FinancePeriod,
} from '@arza/contracts';
import { Badge, Card, CardContent, CardHeader, CardTitle, FactList } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordTable, plainRow } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { HrBlock, RowActions, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { ActionButton, LEDGER_KEY, monthLabel, useLedgerQuery } from './ledger-ui';

// Cierre de periodo y exportación contable (B32). Al cerrar un mes se genera su archivo definitivo
// y nada con fecha en ese mes vuelve a cambiar. Un mes abierto se exporta como preliminar. Formato
// pendiente de validación del Contador.

export function ClosingPanel(): JSX.Element {
  const periods = useLedgerQuery('/v1/finance/periods', financePeriodListResponseSchema);
  const { can } = usePermissions();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Cierre y exportación contable"
        description="Cierre los meses terminados y entregue al Contador el archivo del mes. El CSV para el software contable está pendiente de validar."
      />
      <QueryState query={periods} loadingLabel="Cargando los meses">
        {(result) => <PeriodTable periods={result.data} />}
      </QueryState>
      <FinanceReportsCard />
      {can('finance.export') ? <BatchList /> : null}
    </div>
  );
}

const FINANCE_REPORTS = [
  'income',
  'expenses',
  'petty_cash',
  'costs',
  'budget',
  'reconciliations',
] as const;

/** Los reportes de Finanzas reunidos; cada uno está también en su pantalla. */
function FinanceReportsCard(): JSX.Element {
  const { can } = usePermissions();
  const reports = FINANCE_REPORTS.filter((report) => can(REPORTS[report].permission));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Reportes financieros en Excel</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          El balance general y el estado de resultados los genera el software contable: la
          plataforma no lleva la contabilidad por partida doble.
        </p>
        <div className="flex flex-wrap gap-2">
          {reports.map((report) => (
            <ReportExport key={report} report={report} label={REPORTS[report].title} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function PeriodStatus({ period }: { readonly period: FinancePeriod }): JSX.Element {
  const closed = period.status === 'closed';
  return <Badge tone={closed ? 'neutral' : 'info'}>{closed ? 'Cerrado' : 'Abierto'}</Badge>;
}

function periodCells(period: FinancePeriod): readonly ReactNode[] {
  return [
    <span key="mes" className="font-medium">
      {monthLabel(period.period)}
    </span>,
    <PeriodStatus key="estado" period={period} />,
    period.pending_expenses,
    <PeriodActions key="acciones" period={period} />,
  ];
}

function periodRow(period: FinancePeriod): HrRow {
  return {
    title: monthLabel(period.period),
    status: <PeriodStatus period={period} />,
    mark: period.status,
    content: (
      <>
        <FactList facts={[{ label: 'Gastos sin decidir', value: period.pending_expenses }]} />
        <PeriodActions period={period} />
      </>
    ),
  };
}

function PeriodTable({ periods }: { readonly periods: readonly FinancePeriod[] }): JSX.Element {
  return (
    <RecordTable
      label="Meses contables"
      headers={['Mes', 'Estado', 'Gastos sin decidir', '']}
      items={periods}
      keyOf={(period) => period.period}
      cellsOf={periodCells}
      rowOf={periodRow}
    />
  );
}

function PeriodActions({ period }: { readonly period: FinancePeriod }): JSX.Element {
  const api = useApiClient();
  const { can } = usePermissions();
  const kind = period.status === 'closed' ? 'definitivo' : 'preliminar';
  return (
    <RowActions>
      {period.closable && can('finance.period.close') ? (
        <ActionButton
          label="Cerrar mes"
          variant="primary"
          pendingLabel="Cerrando…"
          ariaLabel={`Cerrar mes ${monthLabel(period.period)}`}
          run={(csrfToken) =>
            api.post('/v1/finance/periods/close', { body: { period: period.period }, csrfToken })
          }
        />
      ) : null}
      <ReportExport
        report="accounting"
        size="sm"
        label="Exportar"
        ariaLabel={`Exportar ${kind} del mes ${monthLabel(period.period)}`}
        start={{ period: period.period }}
        csv={(month) => ({ path: '/v1/finance/exports/accounting', body: { period: month } })}
        invalidate={[LEDGER_KEY]}
      />
    </RowActions>
  );
}

function BatchList(): JSX.Element {
  const batches = useLedgerQuery('/v1/finance/exports', exportBatchListResponseSchema);
  return (
    <HrBlock id="archivos-exportados" title="Archivos exportados">
      <QueryState query={batches} loadingLabel="Cargando archivos">
        {(result) =>
          result.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no se ha exportado ningún mes.</p>
          ) : (
            <BatchTable batches={result.data} />
          )
        }
      </QueryState>
    </HrBlock>
  );
}

const BATCH_HEADERS = [
  'Mes',
  'Tipo',
  'Movimientos',
  'Facturas',
  'Recaudos',
  'Gastos',
  'Caja menor',
  'Exportado',
];

function batchCells(batch: ExportBatch): readonly ReactNode[] {
  return [
    monthLabel(batch.period),
    batch.kind === 'definitive' ? 'Definitivo' : 'Preliminar',
    batch.row_count,
    formatPesos(batch.totals.invoice),
    formatPesos(batch.totals.payment),
    formatPesos(batch.totals.expense),
    formatPesos(batch.totals.petty_cash),
    formatDateTime(batch.exported_at),
  ];
}

function BatchTable({ batches }: { readonly batches: readonly ExportBatch[] }): JSX.Element {
  return (
    <RecordTable
      label="Lotes exportados con sus totales"
      headers={BATCH_HEADERS}
      items={batches}
      keyOf={(batch) => batch.id}
      cellsOf={batchCells}
      rowOf={(batch) => plainRow(BATCH_HEADERS, batchCells(batch))}
    />
  );
}
