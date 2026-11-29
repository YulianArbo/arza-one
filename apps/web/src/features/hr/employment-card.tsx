'use client';

import {
  CONTRACT_TYPES,
  WORK_MODES,
  downloadLinkResponseSchema,
  type MyEmployment,
} from '@arza/contracts';
import { HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { HrActionButton } from './hr-dialog';

function ContractButton({ employeeId }: { readonly employeeId: string }): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Descargar mi contrato"
      pendingLabel="Preparando…"
      ariaLabel="Descargar mi contrato firmado"
      run={async (csrfToken) => {
        const link = await api.post(`/v1/hr/employees/${employeeId}/contract/download-link`, {
          body: {},
          csrfToken,
          schema: downloadLinkResponseSchema,
        });
        window.open(link.url, '_self');
      }}
    />
  );
}

export function EmploymentCard({ employment }: { readonly employment: MyEmployment }): JSX.Element {
  return (
    <HighlightCard title="Mis datos laborales">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt>Cargo</dt>
        <dd>{employment.position.name}</dd>
        <dt>Ingreso</dt>
        <dd>{formatDate(employment.hire_date)}</dd>
        <dt>Contrato</dt>
        <dd>
          {CONTRACT_TYPES[employment.contract_type]} · {WORK_MODES[employment.work_mode]}
        </dd>
        <dt>Banda salarial</dt>
        <dd>{employment.salary_band_label ?? 'Sin contrato registrado'}</dd>
        <dt>Jefe inmediato</dt>
        <dd>{employment.manager?.name ?? 'Talento humano'}</dd>
      </dl>
      {employment.contract_available ? (
        <ContractButton employeeId={employment.employee_id} />
      ) : null}
    </HighlightCard>
  );
}
