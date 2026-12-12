'use client';

import {
  CERTIFICATE_ORIGINS,
  employmentCertificateListSchema,
  type EmploymentCertificate,
} from '@arza/contracts';
import { HighlightCard } from '@arza/ui';
import type { JSX } from 'react';

import { formatDateTime, formatDayOf } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
import {
  DecideCertificate,
  DownloadCertificate,
  IssueCertificate,
  RequestCertificate,
} from './certificate-actions';
import { useHrQuery } from './hr-queries';

// Certificados laborales en Mi perfil y en la ficha (B36; B51, E5.1). Talento Humano los expide
// también sin solicitud y al personal retirado; al retirado le llegan a su correo personal.

function certificateStatus(item: EmploymentCertificate): string {
  if (item.status === 'requested') return 'Radicado';
  if (item.status === 'rejected') return 'Rechazado';
  if (item.pdf_status === 'ready') return 'Disponible';
  if (item.pdf_status === 'failed') return 'Error al generar el PDF';
  return 'Generando PDF';
}

function deliveryNote(item: EmploymentCertificate): string | null {
  if (item.past && item.delivery === 'account') {
    return 'La ficha no tiene correo personal: descárguelo y entrégueselo a la persona.';
  }
  if (item.delivery !== 'email') return null;
  return item.mailed_at === null
    ? 'Se enviará al correo personal cuando el PDF esté listo.'
    : `Enviado al correo personal el ${formatDateTime(item.mailed_at)}.`;
}

function CertificateRow(props: {
  readonly item: EmploymentCertificate;
  readonly own: boolean;
  readonly path: string;
}): JSX.Element {
  const { item, own, path } = props;
  const canReadSalary = usePermissions().canAll('hr.salary.read');
  const downloadable =
    item.pdf_status === 'ready' && (own || canReadSalary || !item.include_salary);
  const note = deliveryNote(item);
  return (
    <li className="space-y-1">
      <p>
        {item.include_salary ? 'Con salario' : 'Sin salario'} · {certificateStatus(item)}
        {item.past ? ' · Texto en pasado' : ''}
      </p>
      <p>
        {formatDayOf(item.created_at)} · {CERTIFICATE_ORIGINS[item.origin]}
        {item.code === null ? '' : ' · ' + item.code}
        {item.addressee === null ? '' : ' · Dirigido a ' + item.addressee}
      </p>
      {note === null ? null : <p className="text-sm text-muted-foreground">{note}</p>}
      {!own && item.status === 'requested' ? <DecideCertificate path={path} item={item} /> : null}
      {downloadable ? <DownloadCertificate path={path} item={item} /> : null}
    </li>
  );
}

export function EmployeeCertificates({
  employeeId,
  retired = false,
}: {
  readonly employeeId?: string;
  readonly retired?: boolean;
}): JSX.Element {
  const own = employeeId === undefined;
  const path = own ? '/v1/hr/me/certificates' : '/v1/hr/employees/' + employeeId + '/certificates';
  const query = useHrQuery(path, employmentCertificateListSchema);
  return (
    <div id="certificados-laborales" className="scroll-mt-20">
      <HighlightCard title="Certificados laborales">
        {own ? (
          <RequestCertificate path={path} />
        ) : (
          <IssueCertificate path={path} retired={retired} />
        )}
        <QueryState query={query} loadingLabel="Cargando certificados laborales">
          {({ data }) =>
            data.length === 0 ? (
              <p>Todavía no hay certificados.</p>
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
