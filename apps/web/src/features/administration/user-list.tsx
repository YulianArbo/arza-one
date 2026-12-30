'use client';

import type { UserSummary } from '@arza/contracts';
import { Badge, Button, EmptyState, FactList, FormField, Pager, SelectField } from '@arza/ui';
import { Users } from 'lucide-react';
import { useState, type JSX, type SubmitEvent } from 'react';

import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { formatDateTime } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { InviteUserDialog } from './invite-user-dialog';
import {
  USER_KIND_LABELS,
  USER_STATUS_LABELS,
  USER_STATUS_TONES,
  personName,
  userPath,
} from './labels';
import { useUserPage, type UserFilters } from './queries';
import { QueryState } from './query-state';
import { nameWithNumber } from '../../lib/format/account-number';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  ...Object.entries(USER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

function userRow(user: UserSummary): HrRow {
  return {
    title: nameWithNumber(personName(user), user.account_number),
    detail: user.email,
    status: <Badge tone={USER_STATUS_TONES[user.status]}>{USER_STATUS_LABELS[user.status]}</Badge>,
    mark: user.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Tipo', value: USER_KIND_LABELS[user.kind] },
            {
              label: 'Roles vigentes',
              value: user.roles.map((role) => role.name).join(', ') || 'Sin roles',
            },
            { label: 'Último ingreso', value: formatDateTime(user.last_login_at) },
          ]}
        />
        <RowActions>
          <OpenRecord href={userPath(user.id)} label="Abrir la ficha" />
        </RowActions>
      </>
    ),
  };
}

function UserTable({ users }: { readonly users: readonly UserSummary[] }): JSX.Element {
  if (users.length === 0) {
    return (
      <EmptyState
        title="No hay usuarios con esos filtros"
        description="Cambie la búsqueda o el estado para ver otras cuentas."
        icon={<Users />}
      />
    );
  }
  return (
    <HrRows label="Usuarios" items={users} empty="" keyOf={(user) => user.id} rowOf={userRow} />
  );
}

function Filters({ onApply }: { readonly onApply: (filters: UserFilters) => void }): JSX.Element {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply({ q, status });
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
    >
      <FormField
        id="buscar-usuario"
        label="Buscar por nombre o correo"
        required={false}
        value={q}
        onChange={(event) => {
          setQ(event.target.value);
        }}
      />
      <SelectField
        id="estado-usuario"
        label="Estado"
        required={false}
        options={STATUS_OPTIONS}
        value={status}
        onChange={(event) => {
          setStatus(event.target.value);
        }}
      />
      <Button type="submit" variant="outline" action="Buscar">
        <ActionIcon label="Buscar" />
        Buscar
      </Button>
    </form>
  );
}

/** Usuarios de la empresa, por páginas (numeral 16.4, patrón de listado). */
export function UserList(): JSX.Element {
  const [filters, setFilters] = useState<UserFilters>({ q: '', status: '' });
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const page = useUserPage(filters, cursors.at(-1) ?? null);
  const permissions = usePermissions();
  const applyFilters = (next: UserFilters): void => {
    setFilters(next);
    setCursors([null]);
  };
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar action={permissions.can('iam.user.invite') ? <InviteUserDialog /> : null}>
        <Filters onApply={applyFilters} />
      </ListToolbar>
      <QueryState query={page} loadingLabel="Cargando usuarios">
        {(data) => (
          <>
            <UserTable users={data.data} />
            <Pager
              page={data}
              hasPrevious={cursors.length > 1}
              pageNumber={cursors.length}
              onPrevious={() => {
                setCursors(cursors.slice(0, -1));
              }}
              onNext={(cursor) => {
                setCursors([...cursors, cursor]);
              }}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
