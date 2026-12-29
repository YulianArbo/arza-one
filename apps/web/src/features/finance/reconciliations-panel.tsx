'use client';

import { reconciliationListResponseSchema, type Reconciliation } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { Scale } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { ActionButton, monthLabel, useLedgerQuery } from './ledger-ui';
import { ReconciliationForm } from './reconciliation-form';

// Conciliación bancaria (B32): por cuenta (nombre corto, nunca el número completo) y mes. Se
// cierra cuando las partidas explican toda la diferencia entre libros y banco.

const STATUS = { draft: 'Borrador', reconciled: 'Conciliada' } as const;

export function ReconciliationsPanel(): JSX.Element {
  const list = useLedgerQuery('/v1/finance/bank-reconciliations', reconciliationListResponseSchema);
  const { can } = usePermissions();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Conciliación bancaria"
        description="Saldo en libros contra saldo del banco, con las partidas que explican la diferencia."
      />
      <RowActions>
        {can('finance.reconciliation.manage') ? (
          <RecordDialog
            triggerLabel="Nueva conciliación"
            title="Nueva conciliación"
            description="Nombre la cuenta con un nombre corto, como «Banco ahorros ···1234»."
          >
            {(close) => <ReconciliationForm onDone={close} />}
          </RecordDialog>
        ) : null}
        <ReportExport report="reconciliations" />
      </RowActions>
      <QueryState query={list} loadingLabel="Cargando conciliaciones">
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState
              icon={<Scale />}
              title="Aún no hay conciliaciones"
              description="Registre la del mes con los saldos y las partidas."
            />
          ) : (
            <ReconciliationTable rows={result.data} />
          )
        }
      </QueryState>
    </div>
  );
}

function ReconciliationStatus({ row }: { readonly row: Reconciliation }): JSX.Element {
  return (
    <Badge tone={row.status === 'reconciled' ? 'success' : 'neutral'}>{STATUS[row.status]}</Badge>
  );
}

function reconciliationCells(row: Reconciliation): readonly ReactNode[] {
  return [
    <span key="cuenta" className="font-medium">
      {row.account}
    </span>,
    monthLabel(row.period),
    formatPesos(row.book_balance),
    formatPesos(row.bank_balance),
    formatPesos(row.unexplained),
    <ReconciliationStatus key="estado" row={row} />,
    <DraftActions key="acciones" row={row} />,
  ];
}

function reconciliationRow(row: Reconciliation): HrRow {
  return {
    title: row.account,
    detail: monthLabel(row.period),
    status: <ReconciliationStatus row={row} />,
    mark: row.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Libros', value: formatPesos(row.book_balance) },
            { label: 'Banco', value: formatPesos(row.bank_balance) },
            { label: 'Sin explicar', value: formatPesos(row.unexplained) },
          ]}
        />
        <DraftActions row={row} />
      </>
    ),
  };
}

function ReconciliationTable({ rows }: { readonly rows: readonly Reconciliation[] }): JSX.Element {
  return (
    <RecordTable
      label="Conciliaciones bancarias"
      headers={['Cuenta', 'Mes', 'Libros', 'Banco', 'Sin explicar', 'Estado', '']}
      items={rows}
      keyOf={(row) => row.id}
      cellsOf={reconciliationCells}
      rowOf={reconciliationRow}
    />
  );
}

function DraftActions({ row }: { readonly row: Reconciliation }): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  if (row.status !== 'draft' || !can('finance.reconciliation.manage')) return null;
  return (
    <RowActions>
      <RecordDialog
        triggerLabel="Editar"
        triggerAriaLabel={`Editar la conciliación ${row.account} ${monthLabel(row.period)}`}
        title="Editar conciliación"
        description="Ajuste los saldos o las partidas."
        variant="outline"
      >
        {(close) => <ReconciliationForm current={row} onDone={close} />}
      </RecordDialog>
      <ActionButton
        label="Cerrar"
        iconFor="Archivar"
        variant="primary"
        pendingLabel="Cerrando…"
        ariaLabel={`Cerrar la conciliación ${row.account} ${monthLabel(row.period)}`}
        run={(csrfToken) =>
          api.post(`/v1/finance/bank-reconciliations/${row.id}/close`, {
            body: {},
            version: row.version,
            csrfToken,
          })
        }
      />
    </RowActions>
  );
}
