import { PORTAL_ROLE_LABELS, createdResponseSchema } from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import {
  ChoiceFields,
  DialogForm,
  Fields,
  optionsOf,
  summaryOf,
  useDialogForm,
  type ChoiceSpec,
  type FieldSpec,
} from '../projects/form-bits';
import { usePortalAction } from './portal-queries';

// Invitar a una persona de la empresa cliente al portal (B30, ficha 17.10).

type InviteKey = 'email' | 'name' | 'role';

const INVITE_TEXTS: readonly FieldSpec<InviteKey>[] = [
  { key: 'name', field: 'display_name', id: 'invitar-nombre', label: 'Nombre' },
  { key: 'email', field: 'email', id: 'invitar-correo', label: 'Correo' },
];

const INVITE_CHOICES: readonly ChoiceSpec<InviteKey>[] = [
  {
    key: 'role',
    field: 'role',
    id: 'invitar-rol',
    label: 'Rol',
    hint: 'El administrador ve todo lo de su empresa y debe usar segundo factor. El usuario ve los proyectos que usted le asigne.',
    options: optionsOf(PORTAL_ROLE_LABELS),
  },
];

function inviteProblems(values: Readonly<Record<InviteKey, string>>): Record<string, string> {
  const found: Record<string, string> = {};
  if (values.name.trim().length < 3) found['display_name'] = 'Escriba el nombre de la persona.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(values.email.trim()))
    found['email'] = 'Revise el correo.';
  return found;
}

/** Envía la invitación y cierra el diálogo. */
function useInviteForm(close: () => void) {
  const api = useApiClient();
  const invite = usePortalAction<object, string>(
    async (body, csrfToken) =>
      (await api.post('/v1/portal/users', { body, schema: createdResponseSchema, csrfToken })).id,
    close,
  );
  const form = useDialogForm(
    { email: '', name: '', role: 'CLIENTE_USUARIO' },
    inviteProblems,
    (values) => {
      invite.execute({
        email: values.email.trim().toLowerCase(),
        display_name: values.name.trim(),
        role: values.role,
      });
    },
  );
  return { invite, form };
}

export function InviteForm({ close }: { readonly close: () => void }): JSX.Element {
  const { invite, form } = useInviteForm(close);
  const change = (key: InviteKey, value: string): void => {
    form.set({ [key]: value });
  };
  return (
    <DialogForm
      problems={form.problems}
      fields={[...summaryOf(INVITE_TEXTS), ...summaryOf(INVITE_CHOICES)]}
      action={invite}
      submitLabel="Enviar invitación"
      onSubmit={form.submit}
    >
      <Fields
        specs={INVITE_TEXTS}
        values={form.values}
        problems={form.problems}
        onChange={change}
      />
      <ChoiceFields
        specs={INVITE_CHOICES}
        values={form.values}
        problems={form.problems}
        onChange={change}
      />
    </DialogForm>
  );
}
