'use client';

import type { UserDetailResponse } from '@arza/contracts';
import { Button, Card, CardContent, CardHeader, CardTitle, TextareaField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { AUDIT_KEYS } from '../audit/queries';
import { usePermissions } from '../session/permissions';
import { FormDialog } from '../tenancy/tenant-dialogs';
import { useAdminAction } from './admin-action';
import { personName } from './labels';
import { ADMIN_KEYS } from './queries';

// Inactivar y reactivar una cuenta interna (B51, E2). Las dos piden un motivo que queda en la
// auditoría. Reactivar devuelve la cuenta invitada y sin roles.

type StatusKind = 'deactivate' | 'reactivate';

interface StatusSpec {
  readonly label: string;
  readonly title: (who: string) => string;
  readonly description: string;
  readonly submit: string;
  readonly done: string;
}

const SPECS: Readonly<Record<StatusKind, StatusSpec>> = {
  deactivate: {
    label: 'Inactivar la cuenta',
    title: (who) => `Inactivar la cuenta de ${who}`,
    description:
      'No podrá entrar a ARZA ONE y se cerrarán todas sus sesiones. Sus registros se conservan.',
    submit: 'Inactivar la cuenta',
    done: 'La cuenta quedó inactiva y se cerraron sus sesiones.',
  },
  reactivate: {
    label: 'Reactivar la cuenta',
    title: (who) => `Reactivar la cuenta de ${who}`,
    description:
      'Conserva su número y su correo. Vuelve invitada, sin contraseña, sin segundo factor y sin roles: le llegará una invitación y los roles se asignan de nuevo.',
    submit: 'Reactivar la cuenta',
    done: 'La cuenta quedó invitada; asígnele los roles que necesite.',
  },
};

function useStatusChange(user: UserDetailResponse, kind: StatusKind, onDone: () => void) {
  const api = useApiClient();
  return useAdminAction<string, unknown>({
    run: (text, csrfToken) =>
      api.post(`/v1/users/${user.id}/actions/${kind}`, { body: { reason: text }, csrfToken }),
    invalidate: [
      ADMIN_KEYS.user(user.id),
      ADMIN_KEYS.users,
      AUDIT_KEYS.history('iam_user', user.id),
    ],
    successMessage: SPECS[kind].done,
    onSuccess: onDone,
  });
}

function statusTrigger(kind: StatusKind): JSX.Element {
  return (
    <Button type="button" variant={kind === 'deactivate' ? 'destructive' : 'outline'}>
      {SPECS[kind].label}
    </Button>
  );
}

function StatusDialog(props: {
  readonly user: UserDetailResponse;
  readonly kind: StatusKind;
}): JSX.Element {
  const spec = SPECS[props.kind];
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const action = useStatusChange(props.user, props.kind, () => {
    setOpen(false);
    setReason('');
  });
  return (
    <FormDialog
      trigger={statusTrigger(props.kind)}
      title={spec.title(personName(props.user))}
      description={spec.description}
      submitLabel={spec.submit}
      pending={action.pending}
      error={action.error}
      open={open}
      onOpenChange={setOpen}
      onSubmit={() => {
        action.execute(reason.trim());
      }}
    >
      <TextareaField
        id={`status-reason-${props.kind}`}
        label="Motivo"
        hint="Entre 10 y 500 caracteres; queda en la auditoría."
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
        }}
      />
      {action.dialog}
    </FormDialog>
  );
}

/** Estado de la cuenta interna de otra persona, según los permisos de quien la mira. */
export function UserStatusCard({
  user,
}: {
  readonly user: UserDetailResponse;
}): JSX.Element | null {
  const permissions = usePermissions();
  const inactive = user.status === 'inactive';
  const canDeactivate = !inactive && permissions.can('iam.user.lock');
  const canReactivate = inactive && permissions.can('iam.user.reactivate');
  if (user.kind !== 'internal' || (!canDeactivate && !canReactivate)) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Estado de la cuenta</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {canReactivate ? (
          <div>
            <StatusDialog user={user} kind="reactivate" />
          </div>
        ) : null}
        {canDeactivate && user.position_managed ? (
          <p className="text-muted-foreground">
            Tiene ficha de colaborador activa: para inactivarla, registre el retiro en Talento
            Humano.
          </p>
        ) : null}
        {canDeactivate && !user.position_managed ? (
          <div>
            <StatusDialog user={user} kind="deactivate" />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
