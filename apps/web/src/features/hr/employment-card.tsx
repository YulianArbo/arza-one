'use client';

import { CONTRACT_TYPES, WORK_MODES, type MyEmployment } from '@arza/contracts';
import { FactList, HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { DocumentButtons } from '../files/document-buttons';

function ContractButton({ employeeId }: { readonly employeeId: string }): JSX.Element {
  return (
    <DocumentButtons
      path={`/v1/hr/employees/${employeeId}/contract/download-link`}
      viewLabel="Ver mi contrato"
      downloadLabel="Descargar mi contrato"
      context="firmado"
    />
  );
}

export function EmploymentCard({ employment }: { readonly employment: MyEmployment }): JSX.Element {
  return (
    <HighlightCard title="Mis datos laborales">
      <FactList
        facts={[
          { label: 'Cargo', value: employment.position.name },
          { label: 'Ingreso', value: formatDate(employment.hire_date) },
          {
            label: 'Contrato',
            value: `${CONTRACT_TYPES[employment.contract_type]} · ${WORK_MODES[employment.work_mode]}`,
          },
          {
            label: 'Banda salarial',
            value: employment.salary_band_label ?? 'Sin contrato registrado',
          },
          { label: 'Jefe inmediato', value: employment.manager?.name ?? 'Talento humano' },
        ]}
      />
      {employment.contract_available ? (
        <ContractButton employeeId={employment.employee_id} />
      ) : null}
    </HighlightCard>
  );
}
