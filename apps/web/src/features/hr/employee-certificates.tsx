'use client';

import {
  downloadLinkResponseSchema,
  employmentCertificateDecisionSchema,
  employmentCertificateListSchema,
  employmentCertificateRequestSchema,
  type EmploymentCertificateList,
} from '@arza/contracts';
import { HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDayOf } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
import { HrActionButton, HrDialogForm } from './hr-dialog';
import { useHrQuery } from './hr-queries';

type Certificate = EmploymentCertificateList['data'][number];

function RequestCertificate({ path }: { readonly path: string }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Solicitar certificado"
      title="Solicitar certificado laboral"
      description="Talento Humano revisará la solicitud. Podrá descargar el PDF desde su perfil cuando esté listo."
      fields={[
        {
          key: 'include_salary',
          label: 'Tipo de certificado',
          options: [
            { value: 'without', label: 'Sin salario' },
            { value: 'with', label: 'Con salario' },
          ],
        },
      ]}
      prepare={(values) => ({
        include_salary:
          values['include_salary'] === '' ? undefined : values['include_salary'] === 'with',
      })}
      schema={employmentCertificateRequestSchema}
      run={(body, csrfToken) => api.post(path, { body, csrfToken })}
      submitLabel="Radicar solicitud"
    />
  );
}

function DecideCertificate({
  path,
  item,
}: {
  readonly path: string;
  readonly item: Certificate;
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

function DownloadCertificate({
  path,
  id,
}: {
  readonly path: string;
  readonly id: string;
}): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Descargar PDF"
      pendingLabel="Preparando…"
      ariaLabel="Descargar certificado laboral en PDF"
      run={async (csrfToken) => {
        const link = await api.post(path + '/' + id + '/download-link', {
          body: {},
          csrfToken,
          schema: downloadLinkResponseSchema,
        });
        window.open(link.url, '_self');
      }}
    />
  );
}

function certificateStatus(item: Certificate): string {
  if (item.status === 'requested') return 'Radicado';
  if (item.status === 'rejected') return 'Rechazado';
  if (item.pdf_status === 'ready') return 'Disponible';
  if (item.pdf_status === 'failed') return 'Error al generar el PDF';
  return 'Generando PDF';
}

function CertificateRow({
  item,
  own,
  path,
}: {
  readonly item: Certificate;
  readonly own: boolean;
  readonly path: string;
}): JSX.Element {
  return (
    <li className="space-y-1">
      <p>
        {item.include_salary ? 'Con salario' : 'Sin salario'} · {certificateStatus(item)}
      </p>
      <p>
        {formatDayOf(item.created_at)}
        {item.code === null ? '' : ' · ' + item.code}
      </p>
      {!own && item.status === 'requested' ? <DecideCertificate path={path} item={item} /> : null}
      {own && item.pdf_status === 'ready' ? <DownloadCertificate path={path} id={item.id} /> : null}
    </li>
  );
}

export function EmployeeCertificates({
  employeeId,
}: {
  readonly employeeId?: string;
}): JSX.Element {
  const own = employeeId === undefined;
  const path = own ? '/v1/hr/me/certificates' : '/v1/hr/employees/' + employeeId + '/certificates';
  const query = useHrQuery(path, employmentCertificateListSchema);
  return (
    <div id="certificados-laborales" className="scroll-mt-20">
      <HighlightCard title="Certificados laborales">
        {own ? <RequestCertificate path={path} /> : null}
        <QueryState query={query} loadingLabel="Cargando certificados laborales">
          {({ data }) =>
            data.length === 0 ? (
              <p>Todavía no hay certificados solicitados.</p>
            ) : (
              <ul className="space-y-3">
                {data.map((item) => (
                  <CertificateRow key={item.id} item={item} own={own} path={path} />
                ))}
              </ul>
            )
          }
        </QueryState>
      </HighlightCard>
    </div>
  );
}
