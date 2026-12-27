import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../components/app-shell/page-header';
import { DocumentExplorer } from '../../../../features/documents/document-explorer';
import { RequirePermission } from '../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Documentos' };

/** Documentos (B22B, boceto 13): el explorador de carpetas. */
export default function DocumentsPage(): JSX.Element {
  return (
    <RequirePermission anyOf={['doc.document.read']}>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Documentos"
          description="Abra una carpeta para consultar los documentos y sus versiones vigentes."
        />
        <DocumentExplorer />
      </div>
    </RequirePermission>
  );
}
