'use client';

import {
  createdResponseSchema,
  type RoleAssignment,
  type UserDetailResponse,
} from '@arza/contracts';
import { FormField, SelectField } from '@arza/ui';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { PERMISSIONS_QUERY_KEY } from '../session/permissions';
import { useAdminAction } from './admin-action';
import { endOfBogotaDay, personName } from './labels';
import { ADMIN_KEYS, useRoles } from './queries';

interface AssignBody {
  readonly role_id: string;
  readonly valid_until: string | null;
}

function useRoleActions(userId: string) {
  const api = useApiClient();
  const invalidate = [
    ADMIN_KEYS.user(userId),
    ADMIN_KEYS.users,
    ADMIN_KEYS.roles,
    PERMISSIONS_QUERY_KEY,
  ];
  const assign = useAdminAction<AssignBody, unknown>({
    run: (body, csrfToken) =>
      api.post(`/v1/users/${userId}/roles`, { body, schema: createdResponseSchema, csrfToken }),
    invalidate,
  });
  const revoke = useAdminAction<string>({
    run: (assignmentId, csrfToken) =>
      api.post(`/v1/users/${userId}/roles/${assignmentId}/actions/revoke`, {
        body: {},
        csrfToken,
      }),
    invalidate,
  });
  return { assign, revoke };
}

/** Roles que todavía se le pueden asignar: del mismo tipo de cuenta y que no tenga ya. */
function useAssignableRoles(user: UserDetailResponse): { value: string; label: string }[] {
  const roles = useRoles();
  const held = new Set(user.assignments.map((item) => item.role.id));
  return (roles.data?.data ?? [])
    .filter((role) => role.audience === user.kind && !held.has(role.id))
    .map((role) => ({ value: role.id, label: role.name }));
}

interface AssignFormProps {
  readonly user: UserDetailResponse;
  readonly onAssign: (body: AssignBody) => void;
  readonly pending: boolean;
}

function AssignForm({ user, onAssign, pending }: AssignFormProps): JSX.Element {
  const options = useAssignableRoles(user);
  const [roleId, setRoleId] = useState('');
  const [until, setUntil] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (roleId !== '') {
      onAssign({ role_id: roleId, valid_until: until === '' ? null : endOfBogotaDay(until) });
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
      <SelectField
        id="asignar-rol"
        label="Asignar un rol"
        options={[{ value: '', label: 'Elija un rol' }, ...options]}
        value={roleId}
        onChange={(event) => {
          setRoleId(event.target.value);
        }}
      />
      <FormField
        id="asignar-vence"
        label="Vence (opcional)"
        hint="El auditor vence a los 90 días como máximo."
        type="date"
        value={until}
        onChange={(event) => {
          setUntil(event.target.value);
        }}
      />
      <SubmitButton
        label="Asignar"
        pendingLabel="Asignando…"
        pending={pending}
        disabled={roleId === ''}
      />
    </form>
  );
}

function assignmentDetail(item: RoleAssignment): string {
  const until = item.valid_until === null ? '' : ` · vence el ${formatDateTime(item.valid_until)}`;
  const by = item.assigned_by === null ? 'el sistema' : personName(item.assigned_by);
  return `Desde el ${formatDateTime(item.valid_from)}${until} · asignó ${by}`;
}

function assignmentRow(item: RoleAssignment, action: ReactNode): HrRow {
  return { title: item.role.name, detail: assignmentDetail(item), content: action };
}

function RevokeButton(props: {
  readonly item: RoleAssignment;
  readonly owner: string;
  readonly onRevoke: (id: string) => void;
  readonly busy: boolean;
}): JSX.Element {
  const { item, owner } = props;
  return (
    <RowActions>
      <ConfirmActionButton
        size="sm"
        label="Retirar"
        title={`¿Retirar el rol ${item.role.name} a ${owner}?`}
        description="Perderá los permisos de ese rol desde su siguiente acción en ARZA ONE."
        confirmLabel="Sí, retirar"
        disabled={props.busy}
        onConfirm={() => {
          props.onRevoke(item.id);
        }}
      />
    </RowActions>
  );
}

interface RolesCardProps {
  readonly user: UserDetailResponse;
  /** Puede asignar y retirar roles, y la ficha no es la suya. */
  readonly canAssign: boolean;
}

/** Roles vigentes de la persona; asignar y retirar según el permiso iam.role.assign. */
export function UserRolesCard({ user, canAssign }: RolesCardProps): JSX.Element {
  const { assign, revoke } = useRoleActions(user.id);
  const error = assign.error ?? revoke.error;
  return (
    <HrBlock id="roles-vigentes" title="Roles vigentes">
      {error === null ? null : <FormError error={error} />}
      <HrRows
        label="Roles vigentes"
        items={user.assignments}
        empty="No tiene roles vigentes."
        keyOf={(item) => item.id}
        rowOf={(item) =>
          assignmentRow(
            item,
            canAssign ? (
              <RevokeButton
                item={item}
                owner={personName(user)}
                onRevoke={revoke.execute}
                busy={revoke.pending}
              />
            ) : null,
          )
        }
      />
      {canAssign ? (
        <div className="rounded-xl border bg-card p-6">
          <AssignForm user={user} onAssign={assign.execute} pending={assign.pending} />
        </div>
      ) : null}
      {assign.dialog}
      {revoke.dialog}
    </HrBlock>
  );
}
