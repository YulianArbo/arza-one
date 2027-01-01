'use client';

import {
  attachCertificateSchema,
  COURSE_ENROLLMENT_STATUS,
  ownActivityListResponseSchema,
  ownEnrollmentListResponseSchema,
  type CourseEnrollmentStatus,
  type OwnActivity,
  type OwnEnrollment,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate, formatDayOf } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { ActivityFacts, ActivityState, AttendButton } from './my-board';
import { MY_WELLBEING } from './wellbeing-parts';

// «Lo mío» (B53): los cursos de la persona con su avance y su certificado, y sus actividades.

export const ENROLLMENT_TONE = {
  requested: 'warning',
  enrolled: 'info',
  certificate_review: 'warning',
  completed: 'success',
  rejected: 'destructive',
  cancelled: 'neutral',
} as const satisfies Readonly<Record<CourseEnrollmentStatus, string>>;

/** Qué sigue en cada estado. */
function nextStep({ status, gives_certificate: certificate }: OwnEnrollment): string {
  const steps: Readonly<Record<CourseEnrollmentStatus, string>> = {
    requested: 'Talento Humano debe confirmar su inscripción.',
    enrolled: certificate
      ? 'Al terminar el curso, adjunte su certificado.'
      : 'Al terminar el curso, Talento Humano lo marcará como terminado.',
    certificate_review: 'Talento Humano está revisando su certificado.',
    completed: 'Terminó este curso.',
    rejected: 'Su inscripción no fue aceptada.',
    cancelled: 'Usted canceló esta inscripción.',
  };
  return steps[status];
}

const pathOf = ({ id }: OwnEnrollment) => `${MY_WELLBEING}/enrollments/${id}`;

function AttachCertificate({ item }: { readonly item: OwnEnrollment }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed={item.status === 'enrolled' && item.gives_certificate}
      label="Adjuntar certificado"
      ariaLabel={`Adjuntar certificado de ${item.course.name}`}
      title={`Adjuntar certificado de ${item.course.name}`}
      description="Solo lo ven usted y Talento Humano."
      fields={[]}
      attachment={{ key: 'file_id', label: 'Certificado: PDF o imagen' }}
      schema={attachCertificateSchema}
      run={(body, csrfToken) =>
        api.post(`${pathOf(item)}/actions/certificate`, { body, csrfToken, version: item.version })
      }
      submitLabel="Enviar a Talento Humano"
    />
  );
}

function CancelEnrollment({ item }: { readonly item: OwnEnrollment }): JSX.Element | null {
  const api = useApiClient();
  if (item.status !== 'requested' && item.status !== 'enrolled') return null;
  return (
    <HrActionButton
      label="Cancelar inscripción"
      pendingLabel="Cancelando…"
      ariaLabel={`Cancelar inscripción a ${item.course.name}`}
      run={(csrfToken) =>
        api.post(`${pathOf(item)}/actions/cancel`, { body: {}, csrfToken, version: item.version })
      }
      confirm={{
        title: `Cancelar inscripción a ${item.course.name}`,
        description:
          'Se libera su cupo. Si se inscribió en el sitio de la entidad, cancele también allá.',
        confirmLabel: 'Sí, cancelar',
      }}
    />
  );
}

function enrollmentRow(item: OwnEnrollment): HrRow {
  return {
    title: item.course.name,
    detail: `${item.partner} · Desde el ${formatDayOf(item.requested_at)}`,
    status: (
      <Badge tone={ENROLLMENT_TONE[item.status]}>{COURSE_ENROLLMENT_STATUS[item.status]}</Badge>
    ),
    mark: String(item.version),
    content: (
      <div className="flex flex-col gap-3">
        <p>{nextStep(item)}</p>
        {item.reason === null ? null : (
          <p>
            <strong>Motivo de Talento Humano:</strong> {item.reason}
          </p>
        )}
        <RowActions>
          <AttachCertificate item={item} />
          {item.has_certificate ? (
            <SupportButton
              path={`${pathOf(item)}/certificate`}
              label="Abrir certificado"
              context={item.course.name}
            />
          ) : null}
          <CancelEnrollment item={item} />
        </RowActions>
      </div>
    ),
  };
}

function activityRow(activity: OwnActivity): HrRow {
  return {
    title: activity.title,
    detail: `${formatDate(activity.scheduled_on)} · ${activity.place}`,
    status: <ActivityState activity={activity} />,
    content: (
      <div className="flex flex-col gap-4">
        <ActivityFacts activity={activity} />
        <RowActions>
          <AttendButton activity={activity} />
        </RowActions>
      </div>
    ),
  };
}

export function MyEnrollments(): JSX.Element {
  const enrollments = useHrQuery(`${MY_WELLBEING}/enrollments`, ownEnrollmentListResponseSchema);
  const activities = useHrQuery(`${MY_WELLBEING}/activities`, ownActivityListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <HrBlock id="mis-cursos" title="Mis cursos">
        <HrNote>Su certificado solo lo ven usted y Talento Humano.</HrNote>
        <QueryState query={enrollments} loadingLabel="Cargando sus cursos">
          {({ data }) => (
            <HrRows
              label="Mis cursos"
              items={data}
              empty="Aún no se ha inscrito en un curso."
              keyOf={(item) => item.id}
              rowOf={enrollmentRow}
            />
          )}
        </QueryState>
      </HrBlock>
      <HrBlock id="mis-actividades" title="Mis actividades">
        <QueryState query={activities} loadingLabel="Cargando sus actividades">
          {({ data }) => (
            <HrRows
              label="Mis actividades"
              items={data}
              empty="Aún no se ha apuntado a una actividad."
              keyOf={(item) => item.id}
              rowOf={activityRow}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
