import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { RequirePermission } from '../../../../../features/session/permissions';
import { EntriesPanel } from '../../../../../features/website/entries-panel';

export const metadata: Metadata = { title: 'Preguntas frecuentes' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['web.entry.read']}>
      <PageHeader
        title="Preguntas frecuentes"
        description="Las respuestas que usan el sitio y su chat público. Otra persona las aprueba."
      />
      <EntriesPanel kind="faq" />
    </RequirePermission>
  );
}
