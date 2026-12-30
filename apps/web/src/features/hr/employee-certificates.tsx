'use client';

import {
  CERTIFICATE_ORIGINS,
  employmentCertificateListSchema,
  type EmploymentCertificate,
} from '@arza/contracts';
import { Badge, HighlightCard } from '@arza/ui';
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
import { HrRows, RowActions, type HrRow } from './hr-block';
import { useHrQuery } from './hr-queries';

// Certificados laborales en Mi perfil y en la ficha (B36; B51, E5.1). Talento Humano los expide
// también sin solicitud y al personal retirado; al retirado le llegan a su correo personal.

type Tone = 'success' | 'warning' | 'destructive' | 'info';

function certificateStatus(item: EmploymentCertificate): readonly [text: string, tone: Tone] {
  if (item.status === 'requested') return ['Radicado', 'warning'];
  if (item.status === 'rejected') return ['Rechazado', 'destructive'];
  if (item.pdf_status === 'ready') return ['Disponible', 'success'];
  if (item.pdf_status === 'failed') return ['Error al generar el PDF', 'destructive'];
  return ['Generando PDF', 'info'];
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

interface CertificateProps {
  readonly item: EmploymentCertificate;
  readonly own: boolean;
  readonly path: string;
  readonly canReadSalary: boolean;
}

/** Los botones que caben; ninguno si el certificado con salario no es para esta persona. */
function certificateActions(props: CertificateProps): JSX.Element | null {
  const { item, own, path, canReadSalary } = props;
  const decides = !own && item.status === 'requested';
  const downloads = item.pdf_status === 'ready' && (own || canReadSalary || !item.include_salary);
  if (!decides && !downloads) return null;
  return (
    <RowActions>
      {decides ? <DecideCertificate path={path} item={item} /> : null}
      {downloads ? <DownloadCertificate path={path} item={item} /> : null}
    </RowActions>
  );
}

/** «10/12/2026 · Expedido sin solicitud · CER-1 · Dirigido a…». */
function certificateDetail(item: EmploymentCertificate): string {
  return [
    formatDayOf(item.created_at),
    CERTIFICATE_ORIGINS[item.origin],
    ...(item.addressee === null ? [] : [`Dirigido a ${item.addressee}`]),
    ...(item.past ? ['Texto en pasado'] : []),
  ].join(' · ');
}

function certificateRow(props: CertificateProps): HrRow {
  const { item } = props;
  const [text, tone] = certificateStatus(item);
  const note = deliveryNote(item);
  const actions = certificateActions(props);
  return {
    code: item.code,
    title: item.include_salary ? 'Con salario' : 'Sin salario',
    detail: certificateDetail(item),
    status: <Badge tone={tone}>{text}</Badge>,
    mark: text,
    content:
      note === null && actions === null ? null : (
        <>
          {note === null ? null : <p>{note}</p>}
          {actions}
        </>
      ),
  };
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
  const canReadSalary = usePermissions().canAll('hr.salary.read');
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
          {({ data }) => (
            <HrRows
              label="Certificados laborales"
              items={data}
              empty="Todavía no hay certificados."
              keyOf={(item) => item.id}
              rowOf={(item) => certificateRow({ item, own, path, canReadSalary })}
            />
          )}
        </QueryState>
      </HighlightCard>
    </div>
  );
}
