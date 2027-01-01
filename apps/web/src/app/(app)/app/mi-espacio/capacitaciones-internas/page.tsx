import type { Metadata } from 'next';
import type { JSX } from 'react';

import { TrainingLoads } from '../../../../../features/internal-trainings/training-loads';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Capacitaciones internas' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <TrainingLoads />
    </RequirePermission>
  );
}
