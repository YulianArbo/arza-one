'use client';

import type { RoleSummary } from '@arza/contracts';
import { Badge, Button, FactList } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { OpenRecord } from '../../components/record-parts';
import { ActionIcon } from '../../lib/ui/action-icon';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { ADMIN_PATHS, USER_KIND_LABELS, rolePath } from './labels';
import { useRoles } from './queries';
import { QueryState } from './query-state';

function roleRow(role: RoleSummary): HrRow {
  return {
    title: role.name,
    detail: role.description,
    status: (
      <Badge tone={role.is_system ? 'info' : 'neutral'}>
        {role.is_system ? 'Del sistema' : 'Personalizado'}
      </Badge>
    ),
    content: (
      <>
        <FactList
          facts={[
            { label: 'Para', value: USER_KIND_LABELS[role.audience] },
            { label: 'Permisos', value: String(role.permission_count) },
            { label: 'Personas', value: String(role.assigned_users) },
          ]}
        />
        <RowActions>
          <OpenRecord href={rolePath(role.id)} label="Abrir el rol" />
        </RowActions>
      </>
    ),
  };
}

/** Roles de la empresa: los del sistema no se editan; los personalizados sí (ficha 17.2). */
export function RoleList(): JSX.Element {
  const roles = useRoles();
  const permissions = usePermissions();
  return (
    <div className="flex flex-col gap-4">
      {permissions.can('iam.role.manage') ? (
        <div>
          <Button asChild>
            <Link href={ADMIN_PATHS.newRole}>
              <ActionIcon label="Crear un rol personalizado" />
              Crear un rol personalizado
            </Link>
          </Button>
        </div>
      ) : null}
      <QueryState query={roles} loadingLabel="Cargando roles">
        {(data) => (
          <HrRows
            label="Roles"
            items={data.data}
            empty="Todavía no hay roles."
            keyOf={(role) => role.id}
            rowOf={roleRow}
          />
        )}
      </QueryState>
    </div>
  );
}
