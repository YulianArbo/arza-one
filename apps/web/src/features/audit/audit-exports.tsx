'use client';

import type { AuditExport } from '@arza/contracts';
import { EmptyState, FactList, Pager, useCursorTrail } from '@arza/ui';
import { Download } from 'lucide-react';
import type { JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, type HrRow } from '../hr/hr-block';
import { changesSummary } from './labels';
import { useAuditExports } from './queries';

function exportRow(item: AuditExport): HrRow {
  return {
    title: item.requested_by.display_name ?? item.requested_by.email ?? '—',
    detail: formatDateTime(item.exported_at),
    status: `${item.row_count.toLocaleString('es-CO')} eventos`,
    content: (
      <FactList
        facts={[
          {
            label: 'Filtros',
            value:
              Object.keys(item.scope).length === 0
                ? 'Todos los eventos'
                : changesSummary(item.scope),
          },
        ]}
      />
    ),
  };
}

/** Exportaciones de la auditoría ya hechas: quién, cuándo y con qué filtros (numeral 13.2). */
export function AuditExports(): JSX.Element {
  const trail = useCursorTrail();
  const page = useAuditExports(trail.cursor);
  return (
    <QueryState query={page} loadingLabel="Cargando las exportaciones">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            title="Todavía no hay exportaciones"
            description="Cuando el auditor exporte la auditoría, quedará registrado aquí."
            icon={<Download />}
          />
        ) : (
          <>
            <HrRows
              label="Exportaciones, la más reciente primero"
              items={data.data}
              empty=""
              keyOf={(item) => item.id}
              rowOf={exportRow}
            />
            <Pager page={data} {...trail.pager} />
          </>
        )
      }
    </QueryState>
  );
}
