import type { Metadata } from 'next';
import type { JSX } from 'react';

import { TrainingReport } from '../../../../../../../features/internal-trainings/training-report';
import { RequirePermission } from '../../../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Informe de capacitación' };

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps): Promise<JSX.Element> {
  const { id } = await params;
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <TrainingReport id={id} />
    </RequirePermission>
  );
}
