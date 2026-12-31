import type { Metadata } from 'next';
import type { JSX } from 'react';

import { MyBreaksPanel } from '../../../../../features/breaks/my-breaks';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Pausas activas' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['sst.incident.report']}>
      <MyBreaksPanel />
    </RequirePermission>
  );
}
