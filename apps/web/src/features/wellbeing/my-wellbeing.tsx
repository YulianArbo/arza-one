'use client';

import { PageHeader, SectionTabs } from '@arza/ui';
import { useState, type JSX } from 'react';

import { MyBoard } from './my-board';
import { MyCourses } from './my-courses';
import { MyEnrollments } from './my-enrollments';

/** Mi perfil › Bienestar y formación (B53). */
export function MyWellbeing(props: { readonly initialTab?: string | undefined }): JSX.Element {
  const [tab, setTab] = useState(props.initialTab ?? 'cartelera');
  return (
    <div className="arza-touch flex flex-col gap-8">
      <PageHeader
        title="Bienestar y formación"
        description="Entérese de lo vigente, apúntese a las actividades y tome cursos."
      />
      <SectionTabs
        label="Bienestar y formación"
        selected={tab}
        onSelect={setTab}
        tabs={[
          { id: 'cartelera', label: 'Cartelera', content: () => <MyBoard /> },
          { id: 'cursos', label: 'Cursos', content: () => <MyCourses /> },
          { id: 'mio', label: 'Lo mío', content: () => <MyEnrollments /> },
        ]}
      />
    </div>
  );
}
