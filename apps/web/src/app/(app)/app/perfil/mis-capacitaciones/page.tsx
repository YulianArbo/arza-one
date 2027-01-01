import type { Metadata } from 'next';
import type { JSX } from 'react';

import { MyTrainings } from '../../../../../features/internal-trainings/my-trainings';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Mis capacitaciones' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <MyTrainings />
    </RequirePermission>
  );
}
