'use client';

import { courseEnrollmentListResponseSchema } from '@arza/contracts';
import { PageHeader, SectionTabs, type SectionTab } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useHrQuery } from '../hr/hr-queries';
import { trainingsOpen } from '../internal-trainings/training-access';
import { TrainingsAdmin } from '../internal-trainings/trainings-admin';
import { usePermissions } from '../session/permissions';
import { AdminBoard } from './admin-board';
import { AdminCourses } from './admin-courses';
import { AdminEnrollments, ENROLLMENTS, isPending } from './admin-enrollments';
import { AdminPartners } from './admin-partners';

/** Oculta hasta el paso 8; con su dirección directa (`?ver=capacitaciones`) se puede revisar. */
const TRAININGS_TAB = 'capacitaciones';

function useTabs(asked: string | undefined): SectionTab[] {
  const { can } = usePermissions();
  const training = can('hr.training.manage');
  const enrollments = useHrQuery(ENROLLMENTS, courseEnrollmentListResponseSchema, training);
  return [
    ...(can('hr.wellbeing.manage')
      ? [{ id: 'cartelera', label: 'Cartelera', content: () => <AdminBoard /> }]
      : []),
    ...(training
      ? [
          { id: 'cursos', label: 'Cursos', content: () => <AdminCourses /> },
          {
            id: 'inscripciones',
            label: 'Inscripciones',
            pending: enrollments.data?.data.filter(isPending).length,
            content: () => <AdminEnrollments />,
          },
          { id: 'entidades', label: 'Entidades', content: () => <AdminPartners /> },
          ...(trainingsOpen() || asked === TRAININGS_TAB
            ? [
                {
                  id: TRAININGS_TAB,
                  label: 'Capacitaciones internas',
                  content: () => <TrainingsAdmin />,
                },
              ]
            : []),
        ]
      : []),
  ];
}

/** Talento y SST › Bienestar y formación (B53). */
export function WellbeingAdmin(props: { readonly initialTab?: string | undefined }): JSX.Element {
  const { initialTab } = props;
  const tabs = useTabs(initialTab);
  const [tab, setTab] = useState(initialTab);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Bienestar y formación"
        description="Publique en la cartelera, ofrezca cursos y lleve las inscripciones."
      />
      <SectionTabs label="Bienestar y formación" tabs={tabs} selected={tab} onSelect={setTab} />
    </div>
  );
}
