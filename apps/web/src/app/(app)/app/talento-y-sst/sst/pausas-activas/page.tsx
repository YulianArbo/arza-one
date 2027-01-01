import type { Metadata } from 'next';
import type { JSX } from 'react';

import { SstBreaks } from '../../../../../../features/breaks/sst-breaks';
import { RequirePermission } from '../../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Pausas activas de SST' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['sst.break.manage']}>
      <SstBreaks />
    </RequirePermission>
  );
}
