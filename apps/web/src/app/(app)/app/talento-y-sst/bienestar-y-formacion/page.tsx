import type { Metadata } from 'next';
import type { JSX } from 'react';

import { RequirePermission } from '../../../../../features/session/permissions';
import { WellbeingAdmin } from '../../../../../features/wellbeing/wellbeing-admin';

export const metadata: Metadata = { title: 'Bienestar y formación de Talento Humano' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['hr.wellbeing.manage', 'hr.training.manage']}>
      <WellbeingAdmin />
    </RequirePermission>
  );
}
