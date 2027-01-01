import type { Metadata } from 'next';
import type { JSX } from 'react';

import { RequirePermission } from '../../../../../features/session/permissions';
import { MyWellbeing } from '../../../../../features/wellbeing/my-wellbeing';

export const metadata: Metadata = { title: 'Bienestar y formación' };

interface WellbeingPageProps {
  /** Pestaña que abre un aviso: `?ver=mio`. */
  readonly searchParams: Promise<{ ver?: string }>;
}

export default async function Page({ searchParams }: WellbeingPageProps): Promise<JSX.Element> {
  const { ver } = await searchParams;
  return (
    <RequirePermission anyOf={['hr.employee.read']}>
      <MyWellbeing initialTab={ver} />
    </RequirePermission>
  );
}
