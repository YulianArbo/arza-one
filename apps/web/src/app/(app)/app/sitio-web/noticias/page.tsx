import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { RequirePermission } from '../../../../../features/session/permissions';
import { EntriesPanel } from '../../../../../features/website/entries-panel';

export const metadata: Metadata = { title: 'Noticias del sitio' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['web.entry.read']}>
      <PageHeader
        title="Noticias del sitio"
        description="Novedades, eventos, ofertas y publicaciones del sitio público. Otra persona las aprueba."
      />
      <EntriesPanel kind="news" />
    </RequirePermission>
  );
}
