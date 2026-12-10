import type { Metadata } from 'next';
import type { JSX } from 'react';

import { AppealsAdmin } from '../../../../../features/hr/discipline-appeals';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Impugnaciones disciplinarias' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['hr.disciplinary.review']}>
      <AppealsAdmin />
    </RequirePermission>
  );
}
