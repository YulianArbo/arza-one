'use client';

import { mySpaceResponseSchema } from '@arza/contracts';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { EmploymentCard } from '../hr/employment-card';
import { EmployeeCertificates } from '../hr/employee-certificates';
import { EmployeeChanges } from '../hr/employee-changes';
import { useHrQuery } from '../hr/hr-queries';
import { usePermissions } from '../session/permissions';
import { ProfileContact } from './profile-contact';
import { ProfileFile } from './profile-file';

export function ProfileEmployment(): JSX.Element | null {
  const allowed = usePermissions().can('hr.employee.read');
  const query = useHrQuery('/v1/hr/me', mySpaceResponseSchema, allowed);
  if (!allowed) return null;
  return (
    <section aria-labelledby="perfil-laboral">
      <h2 id="perfil-laboral" className="mb-4 font-heading text-card-title font-semibold">
        Información laboral
      </h2>
      <QueryState query={query} loadingLabel="Cargando sus datos laborales">
        {({ employment }) =>
          employment === null ? (
            <p>Su cuenta todavía no está vinculada como colaborador.</p>
          ) : (
            // Dentro de una sección, el título de la tarjeta va un nivel por debajo.
            <div className="grid gap-5 [&_h2]:text-base">
              <EmploymentCard employment={employment} />
              <ProfileContact />
              <ProfileFile />
              <EmployeeChanges />
              <EmployeeCertificates />
            </div>
          )
        }
      </QueryState>
    </section>
  );
}
