'use client';

import type { PlatformTenant } from '@arza/contracts';
import { Badge, FactList } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import { QueryState } from '../administration/query-state';
import { HrNote, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { formatDate, limitLabel, PLAN_LABELS, STATUS_LABELS, storageLabel } from './labels';
import { usePlatformTenants } from './queries';
import { ConfirmStatusDialog, DeletionDialog, SuspendDialog } from './status-dialogs';
import { NewTenantDialog, PlanDialog } from './tenant-dialogs';

// Empresas de la plataforma (B48): el operador ve la ficha de cada una (plan, uso y estado), nunca
// su contenido, y desde aquí las da de alta, cambia su plan, las suspende o pide su eliminación.

const STATUS_TONES = {
  active: 'success',
  suspended: 'warning',
  closed: 'neutral',
} as const satisfies Record<PlatformTenant['status'], string>;

function StatusCell({ tenant }: { readonly tenant: PlatformTenant }): JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <Badge tone={STATUS_TONES[tenant.status]}>{STATUS_LABELS[tenant.status]}</Badge>
      {tenant.deletion_due_on === null || tenant.status === 'closed' ? null : (
        <span className="text-xs text-destructive">
          Se elimina el {formatDate(tenant.deletion_due_on)}
        </span>
      )}
      {tenant.suspension_reason === null || tenant.status !== 'suspended' ? null : (
        <span className="text-xs text-muted-foreground">{tenant.suspension_reason}</span>
      )}
    </div>
  );
}

function UsageCell({ tenant }: { readonly tenant: PlatformTenant }): JSX.Element {
  if (tenant.usage === null) return <span className="text-muted-foreground">—</span>;
  const { usage, limits } = tenant;
  return (
    <ul className="text-sm">
      <li>
        Internos: {usage.internal_users} de {limitLabel(limits.max_internal_users)}
      </li>
      <li>
        Portal: {usage.portal_users} de {limitLabel(limits.max_portal_users)}
      </li>
      <li>
        Archivos: {storageLabel(usage.storage_mb)} de {storageLabel(limits.storage_mb)}
      </li>
    </ul>
  );
}

function Actions({ tenant }: { readonly tenant: PlatformTenant }): JSX.Element | null {
  const permissions = usePermissions();
  if (tenant.is_operator || tenant.status === 'closed') {
    return tenant.status === 'closed' ? null : <PlanDialog tenant={tenant} />;
  }
  const canDelete = permissions.can('platform.tenant.delete');
  const pendingDeletion = tenant.deletion_due_on !== null;
  return (
    <div className="flex flex-wrap gap-2">
      <PlanDialog tenant={tenant} />
      {tenant.status === 'active' ? <SuspendDialog tenant={tenant} /> : null}
      {tenant.status === 'suspended' && !pendingDeletion ? (
        <ConfirmStatusDialog tenant={tenant} kind="reactivate" />
      ) : null}
      {canDelete && tenant.status === 'suspended' && !pendingDeletion ? (
        <DeletionDialog tenant={tenant} />
      ) : null}
      {canDelete && pendingDeletion ? (
        <ConfirmStatusDialog tenant={tenant} kind="cancel_deletion" />
      ) : null}
    </div>
  );
}

const taxIdOf = (tenant: PlatformTenant): string =>
  `NIT ${tenant.tax_id}${tenant.is_operator ? ' · Opera la plataforma' : ''}`;
const lastExportOf = (tenant: PlatformTenant): string =>
  tenant.last_export_at === null ? 'Ninguna' : formatDate(tenant.last_export_at);

function tenantCells(tenant: PlatformTenant): ReactNode[] {
  return [
    <span key="name">
      <span className="font-medium">{tenant.legal_name}</span>
      <span className="block text-xs text-muted-foreground">{taxIdOf(tenant)}</span>
    </span>,
    PLAN_LABELS[tenant.plan],
    <UsageCell key="usage" tenant={tenant} />,
    <StatusCell key="status" tenant={tenant} />,
    lastExportOf(tenant),
    <Actions key="actions" tenant={tenant} />,
  ];
}

function tenantRow(tenant: PlatformTenant): HrRow {
  return {
    title: tenant.legal_name,
    detail: taxIdOf(tenant),
    status: <StatusCell tenant={tenant} />,
    mark: tenant.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Plan', value: PLAN_LABELS[tenant.plan] },
            { label: 'Uso', value: <UsageCell tenant={tenant} /> },
            { label: 'Última exportación', value: lastExportOf(tenant) },
          ]}
        />
        <Actions tenant={tenant} />
      </>
    ),
  };
}

const HEADERS = ['Empresa', 'Plan', 'Uso', 'Estado', 'Última exportación', ''];

/** Lista de empresas de la plataforma, para el operador. */
export function PlatformTenants(): JSX.Element {
  const tenants = usePlatformTenants();
  const canManage = usePermissions().can('platform.tenant.manage');
  return (
    <div className="flex flex-col gap-4">
      {canManage ? (
        <div>
          <NewTenantDialog />
        </div>
      ) : null}
      <HrNote>Solo se ve la ficha de cada empresa, nunca su contenido.</HrNote>
      <QueryState query={tenants} loadingLabel="Cargando las empresas de la plataforma">
        {({ data }) => (
          <RecordTable
            label="Empresas de la plataforma"
            headers={HEADERS}
            items={data}
            keyOf={(tenant) => tenant.id}
            cellsOf={tenantCells}
            rowOf={tenantRow}
          />
        )}
      </QueryState>
    </div>
  );
}
