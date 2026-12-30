'use client';

import type { DownloadLinkResponse, FileView } from '@arza/contracts';
import { Badge, Button, EmptyState, FactList } from '@arza/ui';
import { Paperclip } from 'lucide-react';
import { useState, type JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { FilePreview } from './file-preview';
import { FileUpload } from './file-upload';
import {
  REJECTION_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  canPreview,
  formatSize,
  typeLabel,
} from './labels';
import { useDownloadLink, useFiles } from './queries';

/** Pide el enlace de cinco minutos y lo abre: la API entrega el archivo como adjunto. */
export function DownloadButton(props: {
  readonly requestLink: () => Promise<DownloadLinkResponse>;
  readonly label?: string;
  /** «outline» cuando ya hay otra acción principal al lado. */
  readonly variant?: 'primary' | 'outline';
}): JSX.Element {
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const download = (): void => {
    setPending(true);
    setError(null);
    props
      .requestLink()
      .then((link) => {
        window.open(link.url, '_self');
      })
      .catch(setError)
      .finally(() => {
        setPending(false);
      });
  };
  return (
    <div className="flex flex-col gap-1">
      <Button
        size="sm"
        variant={props.variant ?? 'primary'}
        action="Descargar"
        pending={pending}
        failed={error !== null}
        onClick={download}
        disabled={pending}
      >
        {pending ? 'Preparando…' : (props.label ?? 'Descargar')}
      </Button>
      {error === null ? null : <FormError error={error} />}
    </div>
  );
}

function FileActions({ file }: { readonly file: FileView }): JSX.Element | null {
  const requestLink = useDownloadLink();
  if (file.status !== 'available') return null;
  return (
    <RowActions>
      {canPreview(file) ? <FilePreview file={file} /> : null}
      <DownloadButton requestLink={async () => requestLink(file.id)} />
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
