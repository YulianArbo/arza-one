'use client';

import {
  TENANT_EXPORT_TTL_DAYS,
  tenantExportCreatedResponseSchema,
  type TenantExport,
} from '@arza/contracts';
import { Badge, Button, FactList } from '@arza/ui';
import { Download, PackageOpen } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import type { DownloadedFile } from '../../lib/api/api-client';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, type HrRow } from '../hr/hr-block';
import { save } from '../reports/save-file';
import { usePermissions } from '../session/permissions';
import { EXPORT_STATUS_LABELS, formatDate, formatNumber, sizeLabel } from './labels';
import { TENANCY_KEYS, useTenantExports } from './queries';

// Exportación completa de la empresa (B48, decisiones 3 a 5): la pide y la descarga solo la
// Dirección, con su identidad confirmada. Se genera en unos minutos y queda disponible 7 días.

const EXPORT_REASON = 'Exportar todos los datos de la empresa queda en la auditoría.';

function RequestButton({ busy }: { readonly busy: boolean }): JSX.Element {
  const api = useApiClient();
  const action = useAdminAction<undefined, { id: string }>({
    run: (_input, csrfToken) =>
      api.post('/v1/tenant/exports', {
        body: {},
        schema: tenantExportCreatedResponseSchema,
        csrfToken,
      }),
    invalidate: [TENANCY_KEYS.exports],
    reason: EXPORT_REASON,
    successMessage: 'Pedimos la exportación. Estará lista en unos minutos.',
  });
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button
          type="button"
          action="Generar exportación"
          pending={action.pending}
          failed={action.error !== null}
          disabled={busy || action.pending}
          onClick={() => {
            action.execute(undefined);
          }}
        >
          {action.pending ? null : <PackageOpen aria-hidden="true" />}
          {busy ? 'Hay una exportación en curso' : 'Generar exportación'}
        </Button>
      </div>
      {action.error === null ? null : <FormError error={action.error} />}
      {action.dialog}
    </div>
  );
}

function DownloadButton({ entry }: { readonly entry: TenantExport }): JSX.Element {
  const api = useApiClient();
  const action = useAdminAction<undefined, DownloadedFile>({
    run: (_input, csrfToken) =>
      api.download(`/v1/tenant/exports/${entry.id}/download`, { body: {}, csrfToken }),
    invalidate: [],
    reason: EXPORT_REASON,
    onSuccess: save,
    successMessage: null,
  });
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        action="Descargar"
        pending={action.pending}
        failed={action.error !== null}
        disabled={action.pending}
        aria-label={`Descargar la exportación del ${formatDate(entry.requested_at)}`}
        onClick={() => {
          action.execute(undefined);
        }}
      >
        {action.pending ? null : <Download aria-hidden="true" />}
        {action.pending ? 'Descargando…' : 'Descargar'}
      </Button>
      {action.error === null ? null : <FormError error={action.error} />}
      {action.dialog}
    </div>
  );
}

function contentsOf(entry: TenantExport): string {
  if (entry.rows === null) return '—';
  return `${formatNumber(entry.tables ?? 0)} tablas, ${formatNumber(entry.rows)} filas, ${formatNumber(entry.files ?? 0)} archivos`;
}

const sizeOf = (entry: TenantExport): string =>
  entry.size_bytes === null ? '—' : sizeLabel(entry.size_bytes);
const expiryOf = (entry: TenantExport): string =>
  entry.expires_at === null ? '—' : formatDate(entry.expires_at);

function StatusBadge({ entry }: { readonly entry: TenantExport }): JSX.Element {
  return <Badge tone={EXPORT_TONES[entry.status]}>{EXPORT_STATUS_LABELS[entry.status]}</Badge>;
}

function exportCells(entry: TenantExport): ReactNode[] {
  return [
    formatDate(entry.requested_at),
    <StatusBadge key="status" entry={entry} />,
    contentsOf(entry),
    sizeOf(entry),
    expiryOf(entry),
    entry.status === 'ready' ? <DownloadButton key="download" entry={entry} /> : null,
  ];
}

function exportRow(entry: TenantExport): HrRow {
  return {
    title: `Pedida el ${formatDate(entry.requested_at)}`,
    detail: contentsOf(entry),
    status: <StatusBadge entry={entry} />,
    mark: entry.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Tamaño', value: sizeOf(entry) },
            { label: 'Disponible hasta', value: expiryOf(entry) },
          ]}
        />
        {entry.status === 'ready' ? <DownloadButton entry={entry} /> : null}
      </>
    ),
  };
}

const EXPORT_TONES = {
  queued: 'info',
  running: 'info',
  ready: 'success',
  failed: 'destructive',
  expired: 'neutral',
} as const satisfies Record<TenantExport['status'], string>;

const HEADERS = ['Pedida', 'Estado', 'Contenido', 'Tamaño', 'Disponible hasta', ''];

/** Exportaciones completas de la empresa, para la Dirección. */
export function TenantExportsPanel(): JSX.Element {
  const exports = useTenantExports();
  return (
    <HrBlock id="exportacion" title="Exportación completa de la empresa">
      <HrNote>
        Un archivo ZIP con todos los datos de la empresa en hojas de Excel (CSV), sus archivos
        originales y un índice para comprobar que está completo. No incluye contraseñas ni códigos
        de acceso. Queda disponible {TENANT_EXPORT_TTL_DAYS} días.
      </HrNote>
      <QueryState query={exports} loadingLabel="Cargando las exportaciones">
        {({ data }) => (
          <div className="flex flex-col gap-4">
            <RequestButton
              busy={data.some((entry) => entry.status === 'queued' || entry.status === 'running')}
            />
            {data.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no hay exportaciones.</p>
            ) : (
              <RecordTable
                label="Exportaciones de la empresa"
                headers={HEADERS}
                items={data}
                keyOf={(entry) => entry.id}
                cellsOf={exportCells}
                rowOf={exportRow}
              />
            )}
          </div>
        )}
      </QueryState>
    </HrBlock>
  );
}

/** La sección solo existe para quien puede exportar (la Dirección). */
export function TenantExportsSection(): JSX.Element | null {
  return usePermissions().can('core.tenant.export') ? <TenantExportsPanel /> : null;
}
