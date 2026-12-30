'use client';

import {
  downloadLinkResponseSchema,
  employmentCertificateDecisionSchema,
  employmentCertificateRequestSchema,
  issueEmploymentCertificateSchema,
  type EmploymentCertificate,
} from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { usePermissions } from '../session/permissions';
import { HrActionButton, HrDialogForm, orNull } from './hr-dialog';

// Acciones de los certificados laborales (B36; B51, E5.1): pedirlo, revisarlo, expedirlo sin
// solicitud y descargar el PDF.

function salaryOptions(canReadSalary: boolean): { value: string; label: string }[] {
  return [
    { value: 'without', label: 'Sin salario' },
    ...(canReadSalary ? [{ value: 'with', label: 'Con salario' }] : []),
  ];
}

function includeSalary(value: string | undefined): boolean | undefined {
  return value === undefined || value === '' ? undefined : value === 'with';
}

export function RequestCertificate({ path }: { readonly path: string }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label="Solicitar certificado"
      title="Solicitar certificado laboral"
      description="Talento Humano revisará la solicitud. Podrá descargar el PDF desde su perfil cuando esté listo."
      fields={[
        { key: 'include_salary', label: 'Tipo de certificado', options: salaryOptions(true) },
      ]}
      prepare={(values) => ({ include_salary: includeSalary(values['include_salary']) })}
      schema={employmentCertificateRequestSchema}
      run={(body, csrfToken) => api.post(path, { body, csrfToken })}
      submitLabel="Radicar solicitud"
    />
  );
}

/** Expedición directa, también al personal retirado (decisiones 33 y 34). */
export function IssueCertificate({
  path,
  retired,
}: {
  readonly path: string;
  readonly retired: boolean;
}): JSX.Element {
  const api = useApiClient();
  const canReadSalary = usePermissions().canAll('hr.salary.read');
  return (
    <HrDialogForm
      allowed
      label="Expedir certificado"
      title="Expedir certificado laboral"
      description={
        retired
          ? 'El certificado sale en pasado, hasta la fecha de retiro, y se envía al correo personal de la ficha con un enlace que vale 30 días.'
          : 'El colaborador lo verá en su perfil cuando el PDF esté listo.'
      }
      fields={[
        {
          key: 'include_salary',
          label: 'Tipo de certificado',
          options: salaryOptions(canReadSalary),
        },
        { key: 'addressee', label: 'Dirigido a (vacío: «A quien interese»)' },
      ]}
      prepare={(values) => ({
        include_salary: includeSalary(values['include_salary']),
        addressee: orNull(values['addressee']),
      })}
      schema={issueEmploymentCertificateSchema}
      run={(body, csrfToken) => api.post(path, { body, csrfToken })}
      submitLabel="Expedir"
    />
  );
}

export function DecideCertificate({
  path,
  item,
}: {
  readonly path: string;
  readonly item: EmploymentCertificate;
}): JSX.Element {
  const api = useApiClient();
  const canIssue = usePermissions().canAll('hr.salary.read') || !item.include_salary;
  return (
    <HrDialogForm
      allowed
      label="Revisar certificado"
      title="Revisar solicitud de certificado"
      description="Verifique los datos de vinculación y nómina antes de expedir el certificado."
      fields={[
        {
          key: 'decision',
          label: 'Decisión',
          options: [
            ...(canIssue ? [{ value: 'issue', label: 'Expedir certificado' }] : []),
            { value: 'reject', label: 'Rechazar solicitud' },
          ],
        },
      ]}
      schema={employmentCertificateDecisionSchema}
      run={(body, csrfToken) =>
        api.post(path + '/' + item.id + '/actions/decide', {
          body,
          csrfToken,
          version: item.version,
        })
      }
      submitLabel="Guardar decisión"
    />
  );
}

export function DownloadCertificate({
  path,
  item,
}: {
  readonly path: string;
  readonly item: EmploymentCertificate;
}): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Descargar PDF"
      pendingLabel="Preparando…"
      ariaLabel={`Descargar certificado laboral ${item.code ?? ''} en PDF`}
      run={async (csrfToken) => {
        const link = await api.post(path + '/' + item.id + '/download-link', {
          body: {},
          csrfToken,
          schema: downloadLinkResponseSchema,
        });
        window.open(link.url, '_self');
      }}
    />
  );
}
