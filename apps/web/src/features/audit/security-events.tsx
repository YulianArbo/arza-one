'use client';

import type { SecurityEvent } from '@arza/contracts';
import { Badge, EmptyState, FactList, Pager, SelectField, useCursorTrail } from '@arza/ui';
import { ShieldCheck } from 'lucide-react';
import { useState, type JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, type HrRow } from '../hr/hr-block';
import { SEVERITY_LABELS, SEVERITY_TONES, changesSummary } from './labels';
import { useSecurityEvents } from './queries';

const SEVERITY_OPTIONS = [
  { value: '', label: 'Todas' },
  ...Object.entries(SEVERITY_LABELS).map(([value, label]) => ({ value, label })),
];

/** Qué pasó, dicho para la persona; el tipo sin traducir se muestra tal cual. */
const TYPE_LABELS: Readonly<Record<string, string>> = {
  'iam.account.locked': 'Cuenta bloqueada por intentos fallidos',
  'iam.account.locked_by_admin': 'Un administrador bloqueó la cuenta',
  'iam.mfa.failures': 'Códigos equivocados: sesión cerrada y cuenta bloqueada',
  'iam.mfa.reset': 'Se reinició el segundo factor',
  'iam.mfa.changed': 'Pasó el segundo factor a otro celular',
  'iam.mfa.disabled': 'Desactivó el segundo factor',
  'iam.mfa.enabled': 'Activó el segundo factor',
  'iam.mfa.recovery_codes_regenerated': 'Generó códigos de recuperación nuevos',
  'iam.mfa.recovery_code_used': 'Usó un código de recuperación',
  'iam.login.new_device': 'Inició sesión desde un equipo nuevo',
  'iam.login.admin': 'Inició sesión un administrador de la plataforma',
  'data.export.bulk': 'Exportación masiva de datos',
  'iam.permissions.changed': 'Cambiaron los permisos',
  'iam.sessions.revoked': 'Se cerraron todas las sesiones de una persona',
  'iam.sessions.revoked_all': 'Se cerraron todas las sesiones de la empresa',
  'audit.chain.broken': 'La auditoría fue alterada',
};

function securityRow(event: SecurityEvent): HrRow {
  return {
    title: TYPE_LABELS[event.type] ?? event.type,
    detail: `${formatDateTime(event.occurred_at)} · ${event.user?.display_name ?? event.user?.email ?? '—'}`,
    status: <Badge tone={SEVERITY_TONES[event.severity]}>{SEVERITY_LABELS[event.severity]}</Badge>,
    content: (
      <FactList
        facts={[
          { label: 'Tipo', value: event.type },
          { label: 'Desde', value: event.ip ?? '—' },
          { label: 'Detalle', value: changesSummary(event.detail) || '—' },
        ]}
      />
    ),
  };
}

function SecurityTable({ events }: { readonly events: readonly SecurityEvent[] }): JSX.Element {
  if (events.length === 0) {
    return (
      <EmptyState
        title="No hay eventos de seguridad"
        description="Aquí aparecen los bloqueos de cuentas y las alertas sobre la auditoría."
        icon={<ShieldCheck />}
      />
    );
  }
  return (
    <HrRows
      label="Eventos de seguridad, lo más reciente primero"
      items={events}
      empty=""
      keyOf={(event) => event.id}
      rowOf={securityRow}
    />
  );
}

/** Eventos de seguridad de la empresa (audit.security.read). */
export function SecurityEvents(): JSX.Element {
  const [severity, setSeverity] = useState('');
  const trail = useCursorTrail();
  const page = useSecurityEvents({ severity }, trail.cursor);
  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-xs">
        <SelectField
          id="seguridad-gravedad"
          label="Gravedad"
          required={false}
          options={SEVERITY_OPTIONS}
          value={severity}
          onChange={(event) => {
            setSeverity(event.target.value);
            trail.reset();
          }}
        />
      </div>
      <QueryState query={page} loadingLabel="Cargando los eventos de seguridad">
        {(data) => (
          <>
            <SecurityTable events={data.data} />
            <Pager page={data} {...trail.pager} />
          </>
        )}
      </QueryState>
    </div>
  );
}
