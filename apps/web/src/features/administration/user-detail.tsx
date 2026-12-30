'use client';

import type { UserDetailResponse } from '@arza/contracts';
import { Avatar, Badge } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { BackToList } from '../../components/record-parts';
import { formatDateTime } from '../../lib/format/date-time';
import { EntityHistory } from '../audit/entity-history';
import { FactsCard, type Fact } from '../crm/crm-facts';
import { usePermissions } from '../session/permissions';
import { useSession } from '../session/session-provider';
import {
  ADMIN_PATHS,
  USER_KIND_LABELS,
  USER_STATUS_LABELS,
  USER_STATUS_TONES,
  personName,
} from './labels';
import { useUser } from './queries';
import { QueryState } from './query-state';
import { UserActionsCard } from './user-actions';
import { UserPositionCard } from './user-position';
import { UserRolesCard } from './user-roles';
import { UserStatusCard } from './user-status';

function accountFacts(user: UserDetailResponse): Fact[] {
  const { security } = user;
  const facts: Fact[] = [
    ['Número de cuenta', user.account_number ?? '—'],
    ['Correo', user.email],
    ['Tipo', USER_KIND_LABELS[user.kind]],
    ['Creada el', formatDateTime(user.created_at)],
    ['Último ingreso', formatDateTime(user.last_login_at)],
  ];
  if (security === null) return facts;
  facts.push(
    ['Segundo factor', security.second_factor ? 'Configurado' : 'Sin configurar'],
    ['Sesiones abiertas', String(security.active_sessions)],
  );
  if (security.locked_until !== null) {
    facts.push(['Bloqueo por intentos', `Hasta el ${formatDateTime(security.locked_until)}`]);
  }
  return facts;
}

function UserHeader(props: {
  readonly user: UserDetailResponse;
  readonly own: boolean;
}): JSX.Element {
  const { user, own } = props;
  const name = personName(user);
  return (
    <PageHeader
      title={name}
      description={
        own
          ? 'Esta es su propia cuenta: sus roles y su cargo los cambia otro administrador.'
          : undefined
      }
      status={
        <Badge tone={USER_STATUS_TONES[user.status]}>{USER_STATUS_LABELS[user.status]}</Badge>
      }
      media={<Avatar name={name} src={null} size="lg" />}
      eyebrow={<BackToList href={ADMIN_PATHS.users} label="Volver a Usuarios" />}
    />
  );
}

function UserDetail({ user }: { readonly user: UserDetailResponse }): JSX.Element {
  const { session } = useSession();
  const permissions = usePermissions();
  const own = session.user.id === user.id;
  return (
    <>
      <UserHeader user={user} own={own} />
      {own ? null : <UserActionsCard user={user} />}
      {own ? null : <UserStatusCard user={user} />}
      <FactsCard title="Cuenta" facts={accountFacts(user)} />
      <UserRolesCard user={user} canAssign={!own && permissions.can('iam.role.assign')} />
      {user.kind === 'internal' ? (
        <UserPositionCard
          user={user}
          canEdit={!own && permissions.can('iam.user.update') && permissions.can('core.org.read')}
        />
      ) : null}
      <EntityHistory entityType="iam_user" entityId={user.id} />
    </>
  );
}

/** Ficha de un usuario (iam.user.read). */
export function UserDetailPanel({ id }: { readonly id: string }): JSX.Element {
  const user = useUser(id);
  return (
    <QueryState query={user} loadingLabel="Cargando la ficha">
      {(data) => <UserDetail user={data} />}
    </QueryState>
  );
}
