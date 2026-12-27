import {
  OPPORTUNITY_STAGES,
  type FunnelReport,
  type FunnelRow,
  type FunnelRowStatus,
} from '@arza/contracts';

import type { ReportTable } from '../../core/index.js';

// RE-COM-001 Registro de Oportunidades (B22), en Excel desde el B52.

const STATUS_LABELS: Readonly<Record<FunnelRowStatus, string>> = {
  open: 'Abierta',
  won: 'Ganada',
  lost: 'Perdida',
};

function cells(row: FunnelRow): (string | null)[] {
  return [
    row.code,
    row.created_on,
    row.client,
    row.title,
    OPPORTUNITY_STAGES[row.stage],
    row.estimated_value,
    String(row.probability),
    row.weighted_value,
    row.expected_close,
    row.owner,
    STATUS_LABELS[row.status],
    row.lost_reason,
    row.closed_on,
  ];
}

export function funnelTable(report: FunnelReport): ReportTable {
  return {
    columns: [
      { header: 'Código' },
      { header: 'Fecha de creación', kind: 'date' },
      { header: 'Cliente' },
      { header: 'Oportunidad' },
      { header: 'Etapa' },
      { header: 'Valor estimado', kind: 'money' },
      { header: 'Probabilidad', kind: 'percent' },
      { header: 'Valor ponderado', kind: 'money' },
      { header: 'Fecha esperada de cierre', kind: 'date' },
      { header: 'Responsable' },
      { header: 'Estado' },
      { header: 'Motivo de pérdida' },
      { header: 'Fecha de cierre', kind: 'date' },
    ],
    rows: report.rows.map(cells),
  };
}
