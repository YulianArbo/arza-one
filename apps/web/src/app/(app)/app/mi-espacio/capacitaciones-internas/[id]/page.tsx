import type { Metadata } from 'next';
import type { JSX } from 'react';

import { TrainingDetail } from '../../../../../../features/internal-trainings/training-detail';
import { RequirePermission } from '../../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Capacitación interna' };

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps): Promise<JSX.Element> {
  const { id } = await params;
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <TrainingDetail id={id} />
    </RequirePermission>
  );
}
