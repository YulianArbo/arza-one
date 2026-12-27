'use client';

import { fileListResponseSchema, type FileStatus } from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { STATUS_LABELS } from '../files/labels';
import { useFileSender } from '../files/send-file';
import { UploadProgress } from '../files/upload-progress';

// Adjuntar una foto o una evidencia sin salir del formulario (B37). El archivo se sube, el
// antivirus lo revisa y solo cuando queda «Disponible» se puede usar: mientras tanto el formulario
// muestra el estado. Si se rechaza, se informa y se puede elegir otro.

const POLL_MS = 2000;
const UPLOAD_FAILED =
  'No se pudo subir el archivo. Revise que sea una imagen o un PDF permitido y vuelva a intentarlo.';

export interface EvidenceState {
  readonly fileId: string | null;
  readonly busy: boolean;
}

function useFileStatus(fileId: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: ['files', 'sst-evidence', fileId],
    queryFn: ({ signal }) => api.get('/v1/files', { schema: fileListResponseSchema, signal }),
    enabled: fileId !== null,
    select: (list): FileStatus =>
      list.data.find((file) => file.id === fileId)?.status ?? 'pending_upload',
    refetchInterval: (query) => {
      const status = query.state.data?.data.find((file) => file.id === fileId)?.status;
      return status === 'available' || status === 'rejected' ? false : POLL_MS;
    },
  });
}

/** Sube el archivo y entrega su identificador, o el mensaje de la falla. */
function useUpload(
  uploadPath: string,
  onUploaded: (id: string) => void,
  onError: (message: string | null) => void,
) {
  const { progress, send } = useFileSender(uploadPath);
  const upload = async (file: File): Promise<void> => {
    onError(null);
    try {
      onUploaded(await send(file));
    } catch {
      onError(UPLOAD_FAILED);
    }
  };
  return { progress, upload };
}

function StatusLine(props: { readonly status: FileStatus | null; readonly error: string | null }) {
  return (
    <>
      {props.status === null ? null : (
        <p className="text-sm text-muted-foreground" role="status">
          {props.status === 'rejected'
            ? 'El archivo fue rechazado. Elija otro.'
            : STATUS_LABELS[props.status]}
        </p>
      )}
      {props.error === null ? null : (
        <p className="text-sm text-destructive" role="alert">
          {props.error}
        </p>
      )}
    </>
  );
}

export function EvidencePicker(props: {
  readonly id: string;
  readonly label: string;
  readonly accept: string;
  readonly onChange: (state: EvidenceState) => void;
  /** Dónde pedir el enlace de subida; por defecto, Archivos. */
  readonly uploadPath?: string | undefined;
}): JSX.Element {
  const [fileId, setFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const status = useFileStatus(fileId).data ?? null;
  const { onChange } = props;
  useEffect(() => {
    const done = status === 'available' || status === 'rejected';
    onChange({ fileId: status === 'available' ? fileId : null, busy: fileId !== null && !done });
  }, [fileId, status, onChange]);
  const { progress, upload } = useUpload(props.uploadPath ?? '/v1/files', setFileId, setError);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-sm font-medium">
        {props.label}
      </label>
      <input
        id={props.id}
        type="file"
        accept={props.accept}
        className="min-h-11 text-sm"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file !== undefined) void upload(file);
        }}
      />
      <UploadProgress percent={progress} />
      <StatusLine status={status} error={error} />
    </div>
  );
}
