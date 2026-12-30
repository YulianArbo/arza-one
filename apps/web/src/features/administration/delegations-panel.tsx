'use client';

import type { Delegation } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { Repeat } from 'lucide-react';
import type { JSX } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { useSession } from '../session/session-provider';
import { useAdminAction } from './admin-action';
import { DelegationForm } from './delegation-form';
import { DELEGATION_STATUS_LABELS, personName } from './labels';
import { ADMIN_KEYS, useDelegations } from './queries';
import { QueryState } from './query-state';

interface RevokeProps {
  readonly delegation: Delegation;
  readonly canRevoke: boolean;
  readonly busy: boolean;
  readonly onRevoke: (id: string) => void;
}

function RevokeButton(props: RevokeProps): JSX.Element | null {
  const { delegation } = props;
  const open = delegation.status === 'active' || delegation.status === 'scheduled';
  if (!open || !props.canRevoke) return null;
  return (
    <ConfirmActionButton
      size="sm"
      label="Retirar"
      title={`¿Retirar la delegación a ${personName(delegation.to_user)}?`}
      description="Dejará de poder aprobar en nombre de quien delegó desde este momento."
      confirmLabel="Sí, retirar"
      disabled={props.busy}
      onConfirm={() => {
        props.onRevoke(delegation.id);
      }}
    />
  );
}

function StatusBadge({ delegation }: { readonly delegation: Delegation }): JSX.Element {
  return (
    <Badge tone={delegation.status === 'active' ? 'success' : 'neutral'}>
      {DELEGATION_STATUS_LABELS[delegation.status]}
    </Badge>
  );
}

const periodOf = (delegation: Delegation): string =>
  `${formatDateTime(delegation.starts_at)} a ${formatDateTime(delegation.ends_at)}`;

function delegationRow(props: RevokeProps): HrRow {
  const { delegation } = props;
  return {
    title: `${personName(delegation.from_user)} delega en ${personName(delegation.to_user)}`,
    detail: periodOf(delegation),
    status: <StatusBadge delegation={delegation} />,
    mark: delegation.status,
    content: (
      <>
        <FactList facts={[{ label: 'Motivo', value: delegation.reason }]} />
        <RowActions>
          <RevokeButton {...props} />
        </RowActions>
      </>
    ),
  };
}

function useRevokeDelegation() {
  const api = useApiClient();
  return useAdminAction<string>({
    run: (id, csrfToken) =>
      api.post(`/v1/delegations/${id}/actions/revoke`, { body: {}, csrfToken }),
    invalidate: [ADMIN_KEYS.delegations],
  });
}

const HEADERS = ['Delega', 'Recibe', 'Periodo', 'Motivo', 'Estado', ''];

function NoDelegations(): JSX.Element {
  return (
    <EmptyState
      title="Todavía no hay delegaciones"
      description="Aquí verá las delegaciones que usted haga o reciba."
      icon={<Repeat />}
    />
  );
}

function DelegationTable({
  delegations,
}: {
  readonly delegations: readonly Delegation[];
}): JSX.Element {
  const { session } = useSession();
  const permissions = usePermissions();
  const revoke = useRevokeDelegation();
  if (delegations.length === 0) return <NoDelegations />;
  const canRevoke = (item: Delegation): boolean =>
    permissions.canAll('iam.delegation.manage') || item.from_user.id === session.user.id;
  const revokeProps = (delegation: Delegation): RevokeProps => ({
    delegation,
    canRevoke: canRevoke(delegation),
    busy: revoke.pending,
    onRevoke: revoke.execute,
  });
  return (
    <div className="flex flex-col gap-3">
      {revoke.error === null ? null : <FormError error={revoke.error} />}
      <RecordTable
        label="Delegaciones"
        headers={HEADERS}
        items={delegations}
        keyOf={(item) => item.id}
        cellsOf={(item) => [
          personName(item.from_user),
          personName(item.to_user),
          periodOf(item),
          item.reason,
          <StatusBadge key="status" delegation={item} />,
          <RevokeButton key="revoke" {...revokeProps(item)} />,
        ]}
        rowOf={(item) => delegationRow(revokeProps(item))}
      />
      {revoke.dialog}
    </div>
  );
}

/** Delegaciones de aprobaciones (iam.delegation.manage). */
export function DelegationsPanel(): JSX.Element {
  const delegations = useDelegations();
  return (
    <div className="flex flex-col gap-6">
      <DelegationForm />
      <QueryState query={delegations} loadingLabel="Cargando delegaciones">
        {(data) => <DelegationTable delegations={data.data} />}
      </QueryState>
    </div>
  );
}
