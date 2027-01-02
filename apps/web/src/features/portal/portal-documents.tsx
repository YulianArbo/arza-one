'use client';

import { PORTAL_DOCUMENT_LABELS, type PortalDocument } from '@arza/contracts';
import { Badge, EmptyState } from '@arza/ui';
import { FolderOpen } from 'lucide-react';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, type HrRow } from '../hr/hr-block';
import { usePortalDocuments } from './portal-queries';
import { DocumentButtons } from '../files/document-buttons';

// Documentos compartidos (B30, decisión 5): los contratos y actas firmados y los archivos que el
// equipo compartió a propósito. Cada descarga pide un enlace temporal y queda registrada.

function fileNameOf(document: PortalDocument): string {
  const base = document.code ?? document.title;
  return `${base.replace(/[^\p{L}\p{N}._-]+/gu, '-')}.pdf`;
}

function DownloadDocument({ document }: { readonly document: PortalDocument }): JSX.Element {
  return (
    <DocumentButtons
      path={`/v1/portal/documents/${document.kind}/${document.id}/link`}
      context={document.title}
      fileName={fileNameOf(document)}
    />
  );
}

function documentRow(document: PortalDocument): HrRow {
  return {
    title: document.title,
    detail: [document.project, formatDateTime(document.dated_at)]
      .filter((part) => part !== null)
      .join(' · '),
    status: <Badge>{PORTAL_DOCUMENT_LABELS[document.kind]}</Badge>,
    content: <DownloadDocument document={document} />,
  };
}

export function PortalDocumentsPage(): JSX.Element {
  const documents = usePortalDocuments();
  return (
    <>
      <PageHeader
        title="Documentos"
        description="Contratos y actas firmados, y lo que el equipo le compartió."
      />
      <QueryState query={documents} loadingLabel="Cargando sus documentos">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              icon={<FolderOpen />}
              title="Aún no hay documentos"
              description="Aquí aparecerán los documentos firmados y lo que el equipo comparta con usted."
            />
          ) : (
            <HrBlock id="documentos" title="Sus documentos">
              <HrRows
                label="Documentos"
                items={data.data}
                empty=""
                keyOf={(document) => `${document.kind}-${document.id}`}
                rowOf={documentRow}
              />
            </HrBlock>
          )
        }
      </QueryState>
    </>
  );
}
