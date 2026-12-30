'use client';

import {
  reportDownloadsResponseSchema,
  type ReportDownloadsResponse,
  type ReportKey,
} from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { plainRow, RecordTable } from '../../components/record-table';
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

const PERSON_HEADERS = ['Persona', 'Veces', 'Última descarga'];
const DOWNLOAD_HEADERS = ['Fecha', 'Persona', 'Archivo', 'Filtros', 'Filas'];

function personCells(entry: ReportDownloadsResponse['by_person'][number]): string[] {
  return [entry.person, String(entry.count), formatDateTime(entry.last_at)];
}

function downloadCells(entry: ReportDownloadsResponse['data'][number]): string[] {
  return [
    formatDateTime(entry.downloaded_at),
    entry.person,
    entry.format === 'xlsx' ? 'Excel' : 'CSV',
    entry.filters,
    String(entry.row_count),
  ];
}

function HistoryTables({ history }: { readonly history: ReportDownloadsResponse }): JSX.Element {
  if (history.total === 0) {
    return <p className="text-sm text-muted-foreground">Nadie ha descargado este reporte.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">Se ha descargado {times(history.total)}.</p>
      <h4 className="text-sm font-medium">Por persona</h4>
      <RecordTable
        label="Descargas por persona"
        headers={PERSON_HEADERS}
        items={history.by_person}
        keyOf={(entry) => `${entry.person}-${entry.last_at}`}
        cellsOf={personCells}
        rowOf={(entry) => plainRow(PERSON_HEADERS, personCells(entry))}
      />
      <h4 className="text-sm font-medium">Descargas más recientes</h4>
      <RecordTable
        label="Cada descarga"
        headers={DOWNLOAD_HEADERS}
        items={history.data}
        keyOf={(entry) => entry.id}
        cellsOf={downloadCells}
        rowOf={(entry) => plainRow(DOWNLOAD_HEADERS, downloadCells(entry))}
      />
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
