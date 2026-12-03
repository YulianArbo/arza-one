import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { RequirePermission } from '../../../../../features/session/permissions';
import { EntriesPanel } from '../../../../../features/website/entries-panel';

export const metadata: Metadata = { title: 'Proyectos del sitio' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['web.entry.read']}>
      <PageHeader
        title="Proyectos del sitio"
        description="Proyectos que se muestran en el sitio público. Los de un cliente necesitan su autorización firmada."
      />
      <EntriesPanel kind="project" />
    </RequirePermission>
  );
}
