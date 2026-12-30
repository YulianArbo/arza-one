'use client';

import { partyRoleSchema, type PartyDetail, type PartyRole } from '@arza/contracts';
import { Badge, Button, FactList, type Fact } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { HrBlock } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { AuthorizationsCard } from './authorizations-card';
import { identification, KIND_LABELS, ROLE_LABELS } from './labels';
import { PARTY_KEYS } from './queries';

function dataFacts(party: PartyDetail): readonly Fact[] {
  const optional = (label: string, value: string | null): readonly Fact[] =>
    value === null ? [] : [{ label, value }];
  return [
    { label: 'Tipo', value: KIND_LABELS[party.kind] },
    { label: 'Documento', value: identification(party) },
    ...optional('Nombre comercial', party.trade_name),
    { label: 'Correo', value: party.email ?? '—' },
    { label: 'Teléfono', value: party.phone ?? '—' },
    { label: 'Ciudad', value: party.city ?? '—' },
    ...optional('Localidad o comuna', party.zone),
    ...optional('Barrio', party.neighborhood),
    ...optional('Vereda', party.rural_area),
    { label: 'Dirección', value: party.address ?? '—' },
    ...optional('Motivo del estado', party.status_reason),
    { label: 'Registrado el', value: formatDateTime(party.created_at) },
  ];
}

function useRoleChange(partyId: string) {
  const api = useApiClient();
  return useAdminAction<{ role: PartyRole; add: boolean }>({
    run: ({ role, add }, csrfToken) =>
      add
        ? api.post(`/v1/parties/${partyId}/roles`, { body: { role }, csrfToken })
        : api.delete(`/v1/parties/${partyId}/roles/${role}`, { csrfToken }),
    invalidate: [PARTY_KEYS.all],
    reason: 'Los papeles del tercero quedan en la auditoría.',
  });
}

interface RoleItemProps {
  readonly role: PartyRole;
  readonly record: PartyDetail['role_history'][number] | undefined;
  /** Agregar o terminar el papel; sin permiso, no se ofrece. */
  readonly onToggle: ((role: PartyRole, add: boolean) => void) | null;
  readonly pending: boolean;
}

function RoleItem({ role, record, onToggle, pending }: RoleItemProps): JSX.Element {
  const active = record?.is_active === true;
  const action = active ? 'Terminar' : 'Agregar';
  return (
    <li className="flex flex-wrap items-center gap-2">
      <span className="min-w-28 font-medium">{ROLE_LABELS[role]}</span>
      {record === undefined ? (
        <span className="text-muted-foreground">No</span>
      ) : (
        <Badge tone={active ? 'success' : 'neutral'}>
          {active ? `Desde el ${formatDate(record.since)}` : 'Terminado'}
        </Badge>
      )}
      {onToggle === null ? null : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          aria-label={`${action} el papel ${ROLE_LABELS[role]}`}
          onClick={() => {
            onToggle(role, !active);
          }}
        >
          {action}
        </Button>
      )}
    </li>
  );
}

/** Papeles del tercero: los vigentes y los que terminaron (ficha 17.3). */
function RolesCard({ party }: { readonly party: PartyDetail }): JSX.Element {
  const canUpdate = usePermissions().can('party.update');
  const change = useRoleChange(party.id);
  const history = new Map(party.role_history.map((row) => [row.role, row]));
  const onToggle = canUpdate
    ? (role: PartyRole, add: boolean) => {
        change.execute({ role, add });
      }
    : null;
  return (
    <HrBlock id="papeles" title="Papeles" card>
      {change.error === null ? null : <FormError error={change.error} />}
      <ul className="flex flex-col gap-2 text-sm">
        {partyRoleSchema.options.map((role) => (
          <RoleItem
            key={role}
            role={role}
            record={history.get(role)}
            onToggle={onToggle}
            pending={change.pending}
          />
        ))}
      </ul>
      {change.dialog}
    </HrBlock>
  );
}

export function SummaryPanel({ party }: { readonly party: PartyDetail }): JSX.Element {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <HrBlock id="datos" title="Datos" card>
        <FactList facts={dataFacts(party)} />
      </HrBlock>
      <RolesCard party={party} />
      {party.kind === 'person' ? <AuthorizationsCard party={party} /> : null}
    </div>
  );
}
