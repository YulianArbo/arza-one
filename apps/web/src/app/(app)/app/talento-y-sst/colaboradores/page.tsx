import type { Metadata } from 'next';
import type { JSX } from 'react';

import { EmployeeFinder } from '../../../../../features/hr/employee-finder';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Ficha del colaborador' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <EmployeeFinder />
    </RequirePermission>
  );
}
