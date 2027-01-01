'use client';

import {
  COURSE_ENROLLMENT_MODES,
  COURSE_MODALITIES,
  COURSE_STATUS,
  courseOfferListResponseSchema,
  createCourseOfferSchema,
  hrCreatedResponseSchema,
  trainingPartnerListResponseSchema,
  type CourseOffer,
  type TrainingPartner,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm, optionsOf, orNull } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { useHrQuery } from '../hr/hr-queries';
import { PARTNERS } from './admin-partners';
import { CourseFacts, courseSummary, OutsideLink } from './wellbeing-parts';

// Oferta de cursos (B53): se publica y se cierra. «En convenio» solo con el convenio vigente.

const COURSES = '/v1/hr/course-offers';
const YES_NO = [
  { value: 'yes', label: 'Sí' },
  { value: 'no', label: 'No' },
];

const SIGNUP_FIELDS: readonly HrField[] = [
  {
    key: 'enrollment_mode',
    label: 'Dónde se inscribe la persona',
    options: optionsOf(COURSE_ENROLLMENT_MODES),
    value: 'platform',
  },
  {
    key: 'seats',
    label: 'Cupos (opcional)',
    type: 'number',
    hint: 'Déjelo vacío si no hay límite.',
    showWhen: { key: 'enrollment_mode', value: 'platform' },
  },
  {
    key: 'link_url',
    label: 'Sitio de la entidad (si la inscripción es allá)',
    hint: 'Completo, que empiece por https://',
  },
];

/** Jornada, costo, certificado y convenio. */
function conditionFields(partners: readonly TrainingPartner[]): HrField[] {
  const agreed = partners.filter(({ status }) => status === 'in_force').map(({ id }) => id);
  return [
    {
      key: 'within_working_hours',
      label: '¿Es dentro de la jornada?',
      options: YES_NO,
      value: 'no',
    },
    {
      key: 'cost',
      label: 'Costo para el colaborador, en pesos',
      type: 'number',
      value: '0',
      hint: 'Escriba 0 si es gratis.',
    },
    { key: 'gives_certificate', label: '¿Entrega certificado?', options: YES_NO, value: 'yes' },
    {
      key: 'under_agreement',
      label: '¿Se ofrece en convenio?',
      options: YES_NO,
      value: 'no',
      showWhen: { key: 'partner_id', value: agreed },
    },
  ];
}

function courseFields(partners: readonly TrainingPartner[]): HrField[] {
  return [
    {
      key: 'partner_id',
      label: 'Entidad',
      options: partners.map(({ id, party }) => ({ value: id, label: party.name })),
    },
    { key: 'title', label: 'Nombre del curso' },
    { key: 'description', label: 'De qué trata', type: 'textarea' },
    { key: 'modality', label: 'Modalidad', options: optionsOf(COURSE_MODALITIES) },
    { key: 'hours', label: 'Duración en horas', type: 'number' },
    { key: 'starts_on', label: 'Empieza (opcional)', type: 'date' },
    { key: 'ends_on', label: 'Termina (opcional)', type: 'date' },
    { key: 'enroll_until', label: 'Inscripciones hasta (opcional)', type: 'date' },
    { key: 'schedule', label: 'Horario', hint: 'Por ejemplo: martes de 5 a 7 p. m.' },
    ...conditionFields(partners),
    ...SIGNUP_FIELDS,
  ];
}

function courseBody(values: Record<string, string>): unknown {
  const seats = values['seats'] ?? '';
  return {
    ...values,
    hours: Number(values['hours']),
    starts_on: orNull(values['starts_on']),
    ends_on: orNull(values['ends_on']),
    enroll_until: orNull(values['enroll_until']),
    within_working_hours: values['within_working_hours'] === 'yes',
    gives_certificate: values['gives_certificate'] === 'yes',
    under_agreement: values['under_agreement'] === 'yes',
    link_url: orNull(values['link_url']),
    seats: seats === '' ? null : Number(seats),
  };
}

function NewCourse({ partners }: { readonly partners: readonly TrainingPartner[] }) {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed={partners.length > 0}
      label="Publicar curso"
      title="Publicar un curso"
      description="Queda abierto de una vez. No se edita: si algo cambia, ciérrelo y publique otro."
      fields={courseFields(partners)}
      schema={createCourseOfferSchema}
      prepare={courseBody}
      run={(body, csrfToken, idempotencyKey) =>
        api.post(COURSES, { body, csrfToken, idempotencyKey, schema: hrCreatedResponseSchema })
      }
      submitLabel="Publicar curso"
    />
  );
}

function CloseCourse({ course }: { readonly course: CourseOffer }): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Cerrar curso"
      pendingLabel="Cerrando…"
      ariaLabel={`Cerrar curso ${course.title}`}
      run={(csrfToken) =>
        api.post(`${COURSES}/${course.id}/actions/close`, {
          body: {},
          csrfToken,
          version: course.version,
        })
      }
      confirm={{
        title: `Cerrar curso ${course.title}`,
        description:
          'Nadie más podrá inscribirse y no se puede volver a abrir. Lo ya inscrito no cambia.',
        confirmLabel: 'Sí, cerrar',
      }}
    />
  );
}

function takenText({ enrollment_mode: mode, taken_seats: taken, seats }: CourseOffer): string {
  if (mode === 'partner') return 'Los maneja la entidad';
  return seats === null
    ? `${String(taken)} tomados, sin límite`
    : `${String(taken)} de ${String(seats)} tomados`;
}

function courseRow(course: CourseOffer): HrRow {
  return {
    title: course.title,
    detail: courseSummary(course),
    status: (
      <Badge tone={course.status === 'open' ? 'success' : 'neutral'}>
        {COURSE_STATUS[course.status]}
      </Badge>
    ),
    mark: String(course.version),
    content: (
      <div className="flex flex-col gap-4">
        <CourseFacts course={course} seats={takenText(course)} />
        <RowActions>
          {course.link_url === null ? null : (
            <OutsideLink
              href={course.link_url}
              label="Ir al sitio de la entidad"
              context={course.title}
            />
          )}
          {course.status === 'open' ? <CloseCourse course={course} /> : null}
        </RowActions>
      </div>
    ),
  };
}

export function AdminCourses(): JSX.Element {
  const query = useHrQuery(COURSES, courseOfferListResponseSchema);
  const partners = useHrQuery(PARTNERS, trainingPartnerListResponseSchema);
  return (
    <HrBlock id="cursos" title="Cursos" action={<NewCourse partners={partners.data?.data ?? []} />}>
      {partners.data?.data.length === 0 ? (
        <HrNote>
          Para publicar un curso, agregue primero la entidad en la pestaña «Entidades».
        </HrNote>
      ) : null}
      <QueryState query={query} loadingLabel="Cargando los cursos">
        {({ data }) => (
          <HrRows
            label="Cursos"
            items={data}
            empty="Aún no hay cursos publicados."
            keyOf={(course) => course.id}
            rowOf={courseRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
