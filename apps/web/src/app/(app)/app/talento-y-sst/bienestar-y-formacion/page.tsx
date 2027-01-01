import type { Metadata } from 'next';
import type { JSX } from 'react';

import { RequirePermission } from '../../../../../features/session/permissions';
import { WellbeingAdmin } from '../../../../../features/wellbeing/wellbeing-admin';

export const metadata: Metadata = { title: 'Bienestar y formación de Talento Humano' };

interface WellbeingAdminPageProps {
  /** Pestaña que se abre al llegar: `?ver=inscripciones`. */
  readonly searchParams: Promise<{ ver?: string }>;
}

export default async function Page({
  searchParams,
}: WellbeingAdminPageProps): Promise<JSX.Element> {
  const { ver } = await searchParams;
  return (
    <RequirePermission anyOf={['hr.wellbeing.manage', 'hr.training.manage']}>
      <WellbeingAdmin initialTab={ver} />
    </RequirePermission>
  );
}
