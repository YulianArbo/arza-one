'use client';

import {
  MAINTENANCE_KINDS,
  assetMaintenanceListResponseSchema,
  type AssetMaintenance,
} from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { Wrench } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { CompleteMaintenanceForm } from './asset-forms';
import { AssetButton, useAssetQuery } from './asset-ui';

// Mantenimientos de los activos (B34): programados y hechos. Se programan desde el inventario; aquí
// se registran como hechos con su costo, o se quitan los programados por error.

export function MaintenancePanel(): JSX.Element {
  const maintenance = useAssetQuery('/v1/asset-maintenance', assetMaintenanceListResponseSchema);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Mantenimientos de activos"
        description="Mantenimientos preventivos y correctivos. Se programan desde el inventario de activos."
      />
      <QueryState query={maintenance} loadingLabel="Cargando mantenimientos">
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState
              icon={<Wrench />}
              title="Aún no hay mantenimientos"
              description="Los mantenimientos programados aparecerán aquí."
            />
          ) : (
            <MaintenanceTable rows={result.data} />
          )
        }
      </QueryState>
    </div>
  );
}

const HEADERS = ['Activo', 'Tipo', 'Programado', 'Estado', 'Costo', ''];

function MaintenanceBadge({ row }: { readonly row: AssetMaintenance }): JSX.Element {
  const done = row.done_on !== null;
  return <Badge tone={done ? 'success' : 'warning'}>{done ? 'Hecho' : 'Pendiente'}</Badge>;
}

function maintenanceCells(row: AssetMaintenance): readonly ReactNode[] {
  return [
    <div key="activo">
      <span className="font-medium">{row.asset.code}</span>
      <span className="block text-xs text-muted-foreground">{row.asset.name}</span>
    </div>,
    MAINTENANCE_KINDS[row.kind],
    formatDate(row.scheduled_on),
    <div key="estado">
      <MaintenanceBadge row={row} />
      {row.done_on === null ? null : (
        <span className="block text-xs text-muted-foreground">{formatDate(row.done_on)}</span>
      )}
    </div>,
    row.cost === null ? '—' : formatPesos(row.cost),
    <MaintenanceActions key="acciones" row={row} />,
  ];
}

function maintenanceRow(row: AssetMaintenance): HrRow {
  return {
    code: row.asset.code,
    title: row.asset.name,
    detail: `${MAINTENANCE_KINDS[row.kind]} · ${formatDate(row.scheduled_on)}`,
    status: <MaintenanceBadge row={row} />,
    mark: row.done_on ?? '',
    content: (
      <>
        <FactList
          facts={[
            ...(row.done_on === null ? [] : [{ label: 'Hecho', value: formatDate(row.done_on) }]),
            { label: 'Costo', value: row.cost === null ? '—' : formatPesos(row.cost) },
          ]}
        />
        <MaintenanceActions row={row} />
      </>
    ),
  };
}

function MaintenanceTable({ rows }: { readonly rows: readonly AssetMaintenance[] }): JSX.Element {
  return (
    <RecordTable
      label="Mantenimientos"
      headers={HEADERS}
      items={rows}
      keyOf={(row) => row.id}
      cellsOf={maintenanceCells}
      rowOf={maintenanceRow}
    />
  );
}

function MaintenanceActions({ row }: { readonly row: AssetMaintenance }): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  if (row.done_on !== null || !can('asset.manage')) return null;
  return (
    <RowActions>
      <RecordDialog
        triggerLabel="Registrar como hecho"
        triggerAriaLabel={`Registrar como hecho el mantenimiento de ${row.asset.code}`}
        title={`Mantenimiento de ${row.asset.code}`}
        description="Escriba la fecha en que se hizo y su costo."
        size="sm"
      >
        {(close) => <CompleteMaintenanceForm maintenance={row} onDone={close} />}
      </RecordDialog>
      <AssetButton
        label="Quitar"
        pendingLabel="Quitando…"
        ariaLabel={`Quitar el mantenimiento programado de ${row.asset.code}`}
        run={(csrfToken) => api.delete(`/v1/asset-maintenance/${row.id}`, { csrfToken })}
      />
    </RowActions>
  );
}
