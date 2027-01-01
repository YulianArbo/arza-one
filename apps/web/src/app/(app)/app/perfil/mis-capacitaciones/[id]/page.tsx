import type { Metadata } from 'next';
import type { JSX } from 'react';

import { MyTrainingDetail } from '../../../../../../features/internal-trainings/my-training-detail';
import { RequirePermission } from '../../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Mi capacitación' };

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps): Promise<JSX.Element> {
  const { id } = await params;
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <MyTrainingDetail id={id} />
    </RequirePermission>
  );
}
