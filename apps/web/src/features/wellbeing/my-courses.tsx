'use client';

import {
  COURSE_ENROLLMENT_STATUS,
  openCourseListResponseSchema,
  type OpenCourse,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import {
  CourseFacts,
  courseSummary,
  MY_WELLBEING,
  OutsideLink,
  seatsText,
} from './wellbeing-parts';

// Cursos de entidades aliadas (B53). Si la inscripción es en la entidad, la persona va a su sitio y
// vuelve a decir que se inscribió: ARZA ONE no le envía sus datos.

function Enroll({ course }: { readonly course: OpenCourse }): JSX.Element {
  const api = useApiClient();
  // La misma llave en los reintentos: no se inscribe dos veces.
  const [key] = useState(() => crypto.randomUUID());
  const outside = course.enrollment_mode === 'partner';
  const label = outside ? 'Ya me inscribí' : 'Inscribirme';
  return (
    <HrActionButton
      variant={outside ? 'outline' : 'primary'}
      label={label}
      pendingLabel="Inscribiendo…"
      ariaLabel={`${label}: ${course.title}`}
      run={(csrfToken) =>
        api.post(`${MY_WELLBEING}/courses/${course.id}/actions/enroll`, {
          body: {},
          csrfToken,
          idempotencyKey: key,
        })
      }
    />
  );
}

function CourseActions({ course }: { readonly course: OpenCourse }): JSX.Element {
  if (course.enrollment_status !== null) {
    return <p>Su inscripción está en la pestaña «Lo mío».</p>;
  }
  const outside = course.enrollment_mode === 'partner';
  return (
    <>
      {outside ? (
        <HrNote>
          Inscríbase en el sitio de la entidad y vuelva a marcar «Ya me inscribí». ARZA ONE no le
          envía sus datos.
        </HrNote>
      ) : null}
      {course.within_working_hours ? (
        <HrNote>Es dentro de la jornada: acuérdelo antes con su jefe inmediato.</HrNote>
      ) : null}
      <RowActions>
        {course.link_url === null ? null : (
          <OutsideLink
            href={course.link_url}
            label="Ir al sitio de la entidad"
            context={course.title}
          />
        )}
        {!outside && course.seats_left === 0 ? null : <Enroll course={course} />}
      </RowActions>
    </>
  );
}

function CourseState({ course }: { readonly course: OpenCourse }): JSX.Element | undefined {
  const status = course.enrollment_status;
  if (status !== null) return <Badge tone="success">{COURSE_ENROLLMENT_STATUS[status]}</Badge>;
  if (course.enrollment_mode === 'platform' && course.seats_left === 0) {
    return <Badge tone="warning">Sin cupos</Badge>;
  }
  return course.under_agreement ? <Badge tone="info">En convenio</Badge> : undefined;
}

function courseRow(course: OpenCourse): HrRow {
  const seats =
    course.enrollment_mode === 'partner'
      ? 'Los maneja la entidad'
      : seatsText(course.seats_left, course.seats);
  return {
    title: course.title,
    detail: courseSummary(course),
    status: <CourseState course={course} />,
    mark: course.enrollment_status ?? '',
    content: (
      <div className="flex flex-col gap-4">
        <CourseFacts course={course} seats={seats} />
        <CourseActions course={course} />
      </div>
    ),
  };
}

export function MyCourses(): JSX.Element {
  const query = useHrQuery(`${MY_WELLBEING}/courses`, openCourseListResponseSchema);
  return (
    <HrBlock id="cursos" title="Cursos">
      <QueryState query={query} loadingLabel="Cargando los cursos">
        {({ data }) => (
          <HrRows
            label="Cursos"
            items={data}
            empty="Por ahora no hay cursos abiertos."
            keyOf={(course) => course.id}
            rowOf={courseRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
