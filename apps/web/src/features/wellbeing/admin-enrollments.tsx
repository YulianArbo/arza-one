'use client';

import {
  COURSE_ENROLLMENT_STATUS,
  courseEnrollmentListResponseSchema,
  enrollmentReasonSchema,
  type CourseEnrollment,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDayOf } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { ENROLLMENT_TONE } from './my-enrollments';

// Inscripciones a cursos (B53): confirmar o rechazar la solicitud, y aprobar o devolver el
// certificado. A la persona le llega un aviso de cada decisión.

export const ENROLLMENTS = '/v1/hr/course-enrollments';

/** Espera una decisión de Talento Humano. */
export function isPending({ status }: CourseEnrollment): boolean {
  return status === 'requested' || status === 'certificate_review';
}

interface ItemProps {
  readonly item: CourseEnrollment;
}

function useMove(item: CourseEnrollment) {
  const api = useApiClient();
  return (action: string, body: object, csrfToken: string) =>
    api.post(`${ENROLLMENTS}/${item.id}/actions/${action}`, {
      body,
      csrfToken,
      version: item.version,
    });
}

/** Rechazar o devolver: la persona lee el motivo. */
function WithReason(
  props: ItemProps & {
    readonly action: 'reject' | 'return';
    readonly label: string;
  },
): JSX.Element {
  const { item, action, label } = props;
  const move = useMove(item);
  const title = `${label} de ${item.employee.name}`;
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label={label}
      ariaLabel={title}
      title={title}
      description="La persona verá el motivo. No escriba datos de salud ni de clientes."
      fields={[{ key: 'reason', label: 'Motivo', type: 'textarea' }]}
      schema={enrollmentReasonSchema}
      run={(body, csrfToken) => move(action, body, csrfToken)}
      submitLabel={label}
    />
  );
}

function Decide(
  props: ItemProps & {
    readonly action: 'confirm' | 'approve';
    readonly label: string;
  },
): JSX.Element {
  const { item, action, label } = props;
  const move = useMove(item);
  return (
    <HrActionButton
      variant="primary"
      label={label}
      pendingLabel="Guardando…"
      ariaLabel={`${label} de ${item.employee.name}`}
      run={(csrfToken) => move(action, {}, csrfToken)}
    />
  );
}

function Decisions({ item }: ItemProps): JSX.Element | null {
  if (item.status === 'requested') {
    return (
      <>
        <Decide item={item} action="confirm" label="Confirmar inscripción" />
        <WithReason item={item} action="reject" label="Rechazar inscripción" />
      </>
    );
  }
  if (item.status === 'certificate_review') {
    return (
      <>
        <Decide item={item} action="approve" label="Aprobar certificado" />
        <WithReason item={item} action="return" label="Devolver certificado" />
      </>
    );
  }
  if (item.status === 'enrolled' && !item.gives_certificate) {
    return <Decide item={item} action="approve" label="Marcar curso terminado" />;
  }
  return null;
}

function enrollmentRow(item: CourseEnrollment): HrRow {
  const remind = item.status === 'requested' && item.within_working_hours;
  return {
    title: item.employee.name,
    detail: `${item.course.name} · ${item.partner} · ${formatDayOf(item.requested_at)}`,
    status: (
      <Badge tone={ENROLLMENT_TONE[item.status]}>{COURSE_ENROLLMENT_STATUS[item.status]}</Badge>
    ),
    mark: String(item.version),
    content:
      isPending(item) || item.reason !== null || item.has_certificate || needsClosing(item) ? (
        <div className="flex flex-col gap-3">
          {remind ? (
            <p>
              El curso es dentro de la jornada: confirme antes con el jefe inmediato de la persona.
            </p>
          ) : null}
          {item.reason === null ? null : (
            <p>
              <strong>Motivo:</strong> {item.reason}
            </p>
          )}
          <RowActions>
            {item.has_certificate ? (
              <SupportButton
                path={`${ENROLLMENTS}/${item.id}/certificate`}
                label="Abrir certificado"
                context={item.employee.name}
              />
            ) : null}
            <Decisions item={item} />
          </RowActions>
        </div>
      ) : null,
  };
}

function needsClosing({ status, gives_certificate: certificate }: CourseEnrollment): boolean {
  return status === 'enrolled' && !certificate;
}

export function AdminEnrollments(): JSX.Element {
  const query = useHrQuery(ENROLLMENTS, courseEnrollmentListResponseSchema);
  const list = (items: readonly CourseEnrollment[], label: string, empty: string) => (
    <HrRows
      label={label}
      items={items}
      empty={empty}
      keyOf={(item) => item.id}
      rowOf={enrollmentRow}
    />
  );
  return (
    <QueryState query={query} loadingLabel="Cargando las inscripciones">
      {({ data }) => (
        <div className="flex flex-col gap-8">
          <HrBlock id="por-decidir" title="Por decidir">
            <HrNote>El certificado solo lo ven la persona y Talento Humano.</HrNote>
            {list(data.filter(isPending), 'Por decidir', 'No hay inscripciones por decidir.')}
          </HrBlock>
          <HrBlock id="demas-inscripciones" title="Las demás">
            {list(
              data.filter((item) => !isPending(item)),
              'Las demás inscripciones',
              'Aún no hay otras inscripciones.',
            )}
          </HrBlock>
        </div>
      )}
    </QueryState>
  );
}
