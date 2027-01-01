'use client';

import { courseEnrollmentListResponseSchema } from '@arza/contracts';
import { PageHeader, SectionTabs, type SectionTab } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useHrQuery } from '../hr/hr-queries';
import { TrainingsAdmin } from '../internal-trainings/trainings-admin';
import { usePermissions } from '../session/permissions';
import { AdminBoard } from './admin-board';
import { AdminCourses } from './admin-courses';
import { AdminEnrollments, ENROLLMENTS, isPending } from './admin-enrollments';
import { AdminPartners } from './admin-partners';

function useTabs(): SectionTab[] {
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
          {
            id: 'capacitaciones',
            label: 'Capacitaciones internas',
            content: () => <TrainingsAdmin />,
          },
        ]
      : []),
  ];
}

/** Talento y SST › Bienestar y formación (B53). */
export function WellbeingAdmin(props: { readonly initialTab?: string | undefined }): JSX.Element {
  const { initialTab } = props;
  const tabs = useTabs();
  const [tab, setTab] = useState(initialTab);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Bienestar y formación"
        description="Publique en la cartelera, ofrezca cursos, lleve las inscripciones y siga las capacitaciones internas."
      />
      <SectionTabs label="Bienestar y formación" tabs={tabs} selected={tab} onSelect={setTab} />
    </div>
  );
}
