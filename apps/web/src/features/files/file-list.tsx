'use client';

import type { FileView } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { Paperclip } from 'lucide-react';
import { type JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { FileUpload } from './file-upload';
import { REJECTION_LABELS, STATUS_LABELS, STATUS_TONES, formatSize, typeLabel } from './labels';
import { useFiles } from './queries';
import { DocumentButtons } from './document-buttons';

function FileActions({ file }: { readonly file: FileView }): JSX.Element | null {
  if (file.status !== 'available') return null;
  return (
    <RowActions>
      <DocumentButtons path={`/v1/files/${file.id}/download-link`} context={file.file_name} />
    </RowActions>
  );
}

function fileRow(file: FileView): HrRow {
  const about = `${typeLabel(file.mime_type)} · ${formatSize(file.size_bytes)} · ${formatDateTime(file.created_at)}`;
  return {
    title: file.file_name,
    // El motivo del rechazo se lee sin abrir la fila.
    detail: (
      <>
        {about}
        {file.rejection === null ? null : (
          <span className="block text-destructive">{REJECTION_LABELS[file.rejection]}</span>
        )}
      </>
    ),
    status: <Badge tone={STATUS_TONES[file.status]}>{STATUS_LABELS[file.status]}</Badge>,
    mark: file.status,
    content: (
      <>
        <FactList
          facts={[
            {
              label: 'Huella SHA-256',
              value:
                file.sha256 === null ? (
                  '—'
                ) : (
                  <code className="text-xs break-all">{file.sha256}</code>
                ),
            },
          ]}
        />
        <FileActions file={file} />
      </>
    ),
  };
}

function FileTable({ files }: { readonly files: readonly FileView[] }): JSX.Element {
  if (files.length === 0) {
    return (
      <EmptyState
        icon={<Paperclip />}
        title="Todavía no hay archivos"
        description="Los archivos que suba aparecerán aquí con el resultado del antivirus."
      />
    );
  }
  return (
    <HrRows label="Sus archivos" items={files} empty="" keyOf={(file) => file.id} rowOf={fileRow} />
  );
}

/** Archivos que subió la persona, con la carga si tiene permiso (B14). */
export function FileList(): JSX.Element {
  const files = useFiles();
  const canUpload = usePermissions().can('doc.document.create');
  return (
    <div className="flex flex-col gap-5">
      {canUpload ? <FileUpload /> : null}
      <QueryState query={files} loadingLabel="Cargando los archivos">
        {(data) => <FileTable files={data.data} />}
      </QueryState>
    </div>
  );
}
