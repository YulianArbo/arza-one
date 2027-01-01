import type { Metadata } from 'next';
import type { JSX } from 'react';

import { MyAttempt } from '../../../../../../../../features/internal-trainings/my-attempt';
import { RequirePermission } from '../../../../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Cuestionario' };

interface PageProps {
  readonly params: Promise<{ id: string; attempt: string }>;
}

export default async function Page({ params }: PageProps): Promise<JSX.Element> {
  const { id, attempt } = await params;
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <MyAttempt trainingId={id} attemptId={attempt} />
    </RequirePermission>
  );
}
