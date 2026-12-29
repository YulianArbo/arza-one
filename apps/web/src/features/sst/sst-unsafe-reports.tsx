'use client';

import {
  UNSAFE_REPORT_STATUS,
  attendUnsafeReportSchema,
  unsafeReportListResponseSchema,
  type UnsafeReport,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, optionsOf } from '../hr/hr-dialog';
import { usePermissions } from '../session/permissions';
import { useSstQuery } from './sst-queries';

// Actos y condiciones inseguras (B37, decisión 6): lo que reporta cualquier persona y su atención.

function AttendDialog({ item }: { readonly item: UnsafeReport }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  return (
    <HrDialogForm
      allowed={canAll('sst.incident.investigate') && item.status !== 'closed'}
      label="Atender"
      title={`Atender ${item.code}`}
      description={item.description}
      fields={[
        {
          key: 'status',
          label: 'Estado',
          options: optionsOf({ in_progress: 'En atención', closed: 'Atendido' }),
        },
        { key: 'response', label: 'Qué se hizo o qué se hará' },
      ]}
      schema={attendUnsafeReportSchema}
      run={(body, csrfToken) =>
        api.post(`/v1/sst/unsafe-reports/${item.id}/actions/attend`, {
          body,
          csrfToken,
          version: item.version,
        })
      }
      submitLabel="Guardar"
    />
  );
}

const UNSAFE_TONE = { reported: 'warning', in_progress: 'info', closed: 'success' } as const;

function unsafeRow(item: UnsafeReport): HrRow {
  return {
    code: item.code,
    title: item.location,
    detail: item.description,
    status: <Badge tone={UNSAFE_TONE[item.status]}>{UNSAFE_REPORT_STATUS[item.status]}</Badge>,
    mark: String(item.version),
    content: (
      <>
        <p>Reportado por {item.reported_by.name}</p>
        {item.response === null ? null : <p>Respuesta: {item.response}</p>}
        <RowActions>
          {item.photo_file_id === null ? null : (
            <SupportButton
              path={`/v1/sst/unsafe-reports/${item.id}/photo`}
              label="Abrir foto"
              context={item.code}
            />
          )}
          <AttendDialog item={item} />
        </RowActions>
      </>
    ),
  };
}

export function UnsafeReports(): JSX.Element {
  const query = useSstQuery('/v1/sst/unsafe-reports', unsafeReportListResponseSchema);
  return (
    <HrBlock id="actos-condiciones" title="Actos y condiciones inseguras">
      <QueryState query={query} loadingLabel="Cargando reportes">
        {({ data }) => (
          <HrRows
            label="Actos y condiciones inseguras"
            items={data}
            empty="No hay reportes."
            keyOf={(item) => item.id}
            rowOf={unsafeRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
