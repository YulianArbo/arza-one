'use client';

import { setEmployeeSiteSchema, siteListResponseSchema, type Employee } from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { HrDialogForm } from './hr-dialog';
import { useHrQuery } from './hr-queries';

// Sede de trabajo del colaborador (B51, E7, decisión 58): la indica Talento Humano. SST la usa para
// saber qué peligros de sus cargos le aplican; sin sede, le aplican los de todas las sedes.

const ANY_SITE = '';

function ChangeSite({ employee }: { readonly employee: Employee }): JSX.Element {
  const api = useApiClient();
  const sites = useHrQuery('/v1/sites', siteListResponseSchema);
  const options = [
    { value: ANY_SITE, label: 'Sin indicar (todas las sedes)' },
    ...(sites.data?.data ?? [])
      .filter((site) => site.is_active)
      .map((site) => ({ value: site.id, label: site.name })),
  ];
  return (
    <HrDialogForm
      allowed
      label="Cambiar sede"
      title="Sede de trabajo"
      description="Define qué peligros de la matriz le aplican según la sede."
      fields={[{ key: 'site_id', label: 'Sede', options, value: employee.site?.id ?? ANY_SITE }]}
      schema={setEmployeeSiteSchema}
      prepare={(values) => ({
        site_id: values['site_id'] === ANY_SITE ? null : values['site_id'],
      })}
      run={(body, csrfToken) =>
        api.put(`/v1/hr/employees/${employee.id}/site`, {
          body,
          csrfToken,
          version: employee.version,
        })
      }
      submitLabel="Guardar"
    />
  );
}

export function EmployeeSite(props: {
  readonly employee: Employee;
  readonly editable: boolean;
}): JSX.Element {
  const site = props.employee.site;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p>
        Sede de trabajo:{' '}
        <strong>{site === null ? 'sin indicar (le aplican todas las sedes)' : site.name}</strong>
      </p>
      {props.editable ? <ChangeSite employee={props.employee} /> : null}
    </div>
  );
}
