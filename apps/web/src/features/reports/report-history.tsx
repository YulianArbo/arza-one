'use client';

import {
  reportDownloadsResponseSchema,
  type ReportDownloadsResponse,
  type ReportKey,
} from '@arza/contracts';
import { SimpleTable, TableCell, TableRow } from '@arza/ui';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';

// Historial de descargas de un reporte: cuántas veces, quién, cuándo y con qué filtros.

export function reportHistoryKey(report: ReportKey): readonly string[] {
  return ['reports', 'downloads', report];
}

function times(count: number): string {
  return count === 1 ? '1 vez' : `${String(count)} veces`;
}

function HistoryTables({ history }: { readonly history: ReportDownloadsResponse }): JSX.Element {
  if (history.total === 0) {
    return <p className="text-sm text-muted-foreground">Nadie ha descargado este reporte.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">Se ha descargado {times(history.total)}.</p>
      <SimpleTable
        headers={['Persona', 'Veces', 'Última descarga']}
        caption="Por persona"
        scrollLabel="Descargas por persona"
      >
        {history.by_person.map((entry) => (
          <TableRow key={`${entry.person}-${entry.last_at}`}>
            <TableCell>{entry.person}</TableCell>
            <TableCell className="tabular-nums">{entry.count}</TableCell>
            <TableCell>{formatDateTime(entry.last_at)}</TableCell>
          </TableRow>
        ))}
      </SimpleTable>
      <SimpleTable
        scrollLabel="Cada descarga"
        headers={['Fecha', 'Persona', 'Archivo', 'Filtros', 'Filas']}
        caption="Descargas más recientes"
      >
        {history.data.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell>{formatDateTime(entry.downloaded_at)}</TableCell>
            <TableCell>{entry.person}</TableCell>
            <TableCell>{entry.format === 'xlsx' ? 'Excel' : 'CSV'}</TableCell>
            <TableCell>{entry.filters}</TableCell>
            <TableCell className="tabular-nums">{entry.row_count}</TableCell>
          </TableRow>
        ))}
      </SimpleTable>
    </div>
  );
}

export function ReportHistory({ report }: { readonly report: ReportKey }): JSX.Element {
  const api = useApiClient();
  const query = useQuery({
    queryKey: reportHistoryKey(report),
    queryFn: ({ signal }) =>
      api.get(`/v1/reports/${report}/downloads`, { schema: reportDownloadsResponseSchema, signal }),
  });
  return (
    <section aria-label="Historial de descargas" className="flex flex-col gap-3 border-t pt-4">
      <h3 className="text-sm font-semibold">Historial de descargas</h3>
      <QueryState query={query} loadingLabel="Cargando el historial">
        {(history) => <HistoryTables history={history} />}
      </QueryState>
    </section>
  );
}
