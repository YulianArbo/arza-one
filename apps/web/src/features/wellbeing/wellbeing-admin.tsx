'use client';

import { courseEnrollmentListResponseSchema } from '@arza/contracts';
import { PageHeader, SectionTabs, type SectionTab } from '@arza/ui';
import type { JSX } from 'react';

import { useHrQuery } from '../hr/hr-queries';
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
        ]
      : []),
  ];
}

/** Talento y SST › Bienestar y formación (B53). */
export function WellbeingAdmin(): JSX.Element {
  const tabs = useTabs();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Bienestar y formación"
        description="Publique en la cartelera, ofrezca cursos y lleve las inscripciones."
      />
      <SectionTabs label="Bienestar y formación" tabs={tabs} />
    </div>
  );
}
