'use client';

import {
  ASSIGNMENT_STATUS,
  MAINTENANCE_KINDS,
  assetDetailResponseSchema,
  type AssetAssignment,
  type AssetMaintenance,
} from '@arza/contracts';
import type { JSX } from 'react';

import { RecordTable, plainRow } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { useAssetQuery } from './asset-ui';

// Historial de un activo (B34): quién lo ha tenido, con qué comodato, y sus mantenimientos.

export function AssetHistory({ assetId }: { readonly assetId: string }): JSX.Element {
  const detail = useAssetQuery(`/v1/assets/${assetId}`, assetDetailResponseSchema);
  return (
    <QueryState query={detail} loadingLabel="Cargando historial">
      {(result) => (
        <div className="flex flex-col gap-5">
          <AssignmentHistory rows={result.assignments} />
          <MaintenanceHistory rows={result.maintenance} />
        </div>
      )}
    </QueryState>
  );
}

function assignmentNote(row: AssetAssignment): string {
  if (row.status === 'returned') {
    return `Devuelto el ${formatDate(row.returned_on ?? row.assigned_on)}: ${row.return_note ?? ''}`;
  }
  if (row.status === 'cancelled') return row.closed_reason ?? '';
  return row.record_code ?? '';
}

const ASSIGNMENT_HEADERS = ['Responsable', 'Entrega', 'Estado', 'Detalle'];
const MAINTENANCE_HEADERS = ['Tipo', 'Programado', 'Hecho', 'Costo'];

function assignmentCells(row: AssetAssignment): readonly string[] {
  return [
    row.holder.name,
    formatDate(row.assigned_on),
    ASSIGNMENT_STATUS[row.status],
    assignmentNote(row),
  ];
}

function maintenanceCells(row: AssetMaintenance): readonly string[] {
  return [
    MAINTENANCE_KINDS[row.kind],
    formatDate(row.scheduled_on),
    row.done_on === null ? 'Pendiente' : formatDate(row.done_on),
    row.cost === null ? '—' : formatPesos(row.cost),
  ];
}

function AssignmentHistory({ rows }: { readonly rows: readonly AssetAssignment[] }): JSX.Element {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Sin asignaciones registradas.</p>;
  }
  return (
    <RecordTable
      label="Asignaciones"
      headers={ASSIGNMENT_HEADERS}
      items={rows}
      keyOf={(row) => row.id}
      cellsOf={assignmentCells}
      rowOf={(row) => plainRow(ASSIGNMENT_HEADERS, assignmentCells(row))}
    />
  );
}

function MaintenanceHistory({ rows }: { readonly rows: readonly AssetMaintenance[] }): JSX.Element {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Sin mantenimientos registrados.</p>;
  }
  return (
    <RecordTable
      label="Mantenimientos"
      headers={MAINTENANCE_HEADERS}
      items={rows}
      keyOf={(row) => row.id}
      cellsOf={maintenanceCells}
      rowOf={(row) => plainRow(MAINTENANCE_HEADERS, maintenanceCells(row))}
    />
  );
}
