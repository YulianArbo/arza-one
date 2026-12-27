'use client';

import {
  REPORTS,
  exportBatchListResponseSchema,
  financePeriodListResponseSchema,
  type ExportBatch,
  type FinancePeriod,
} from '@arza/contracts';
import { Badge, Card, CardContent, CardHeader, CardTitle, SimpleTable } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDateTime } from '../../lib/format/date-time';
import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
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
    <div className="flex flex-col gap-4">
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

function PeriodTable({ periods }: { readonly periods: readonly FinancePeriod[] }): JSX.Element {
  return (
    <SimpleTable headers={['Mes', 'Estado', 'Gastos sin decidir', '']} caption="Meses contables">
      {periods.map((period) => (
        <tr key={period.period}>
          <td className="p-2 font-medium">{monthLabel(period.period)}</td>
          <td className="p-2">
            <Badge>{period.status === 'closed' ? 'Cerrado' : 'Abierto'}</Badge>
          </td>
          <td className="p-2">{period.pending_expenses}</td>
          <td className="p-2">
            <PeriodActions period={period} />
          </td>
        </tr>
      ))}
    </SimpleTable>
  );
}

function PeriodActions({ period }: { readonly period: FinancePeriod }): JSX.Element {
  const api = useApiClient();
  const { can } = usePermissions();
  const kind = period.status === 'closed' ? 'definitivo' : 'preliminar';
  return (
    <div className="flex flex-wrap gap-2">
      {period.closable && can('finance.period.close') ? (
        <ActionButton
          label="Cerrar mes"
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
    </div>
  );
}

function BatchList(): JSX.Element {
  const batches = useLedgerQuery('/v1/finance/exports', exportBatchListResponseSchema);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Archivos exportados</CardTitle>
      </CardHeader>
      <CardContent>
        <QueryState query={batches} loadingLabel="Cargando archivos">
          {(result) =>
            result.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no se ha exportado ningún mes.</p>
            ) : (
              <BatchTable batches={result.data} />
            )
          }
        </QueryState>
      </CardContent>
    </Card>
  );
}

function BatchTable({ batches }: { readonly batches: readonly ExportBatch[] }): JSX.Element {
  return (
    <SimpleTable
      headers={[
        'Mes',
        'Tipo',
        'Movimientos',
        'Facturas',
        'Recaudos',
        'Gastos',
        'Caja menor',
        'Exportado',
      ]}
      caption="Lotes exportados con sus totales"
    >
      {batches.map((batch) => (
        <tr key={batch.id}>
          <td className="p-2">{monthLabel(batch.period)}</td>
          <td className="p-2">{batch.kind === 'definitive' ? 'Definitivo' : 'Preliminar'}</td>
          <td className="p-2">{batch.row_count}</td>
          <td className="p-2">{formatPesos(batch.totals.invoice)}</td>
          <td className="p-2">{formatPesos(batch.totals.payment)}</td>
          <td className="p-2">{formatPesos(batch.totals.expense)}</td>
          <td className="p-2">{formatPesos(batch.totals.petty_cash)}</td>
          <td className="p-2">{formatDateTime(batch.exported_at)}</td>
        </tr>
      ))}
    </SimpleTable>
  );
}
