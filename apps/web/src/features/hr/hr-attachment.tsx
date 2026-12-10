'use client';

import { useCallback, useState, type JSX } from 'react';

import { EvidencePicker, type EvidenceState } from '../sst/evidence-picker';

// Soporte adjunto en un formulario de Talento Humano (B51, E3): ausencias, formación y hojas de
// vida. El archivo se sube en la misma pantalla, pasa por el antivirus y solo cuando queda
// disponible viaja con el registro. Es opcional: sin archivo se envía null.

export interface HrAttachment {
  /** Campo del cuerpo que recibe el identificador del archivo. */
  readonly key: string;
  readonly label: string;
  readonly accept?: string;
  /** Dónde pedir el enlace de subida; por defecto, Archivos. */
  readonly uploadPath?: string;
}

/** PDF o imagen, como los soportes de la historia laboral. */
const SUPPORT_TYPES = 'application/pdf,image/jpeg,image/png';

const NO_FILE: EvidenceState = { fileId: null, busy: false };

export const ATTACHMENT_BUSY = 'Espere a que el antivirus termine de revisar el archivo.';

export interface AttachmentState {
  readonly picker: JSX.Element | null;
  readonly busy: boolean;
  /** Agrega el archivo al cuerpo ya preparado. */
  readonly attach: (prepared: unknown) => unknown;
}

export function useAttachment(attachment: HrAttachment | undefined): AttachmentState {
  const [file, setFile] = useState<EvidenceState>(NO_FILE);
  const onChange = useCallback((state: EvidenceState) => {
    setFile(state);
  }, []);
  if (attachment === undefined) return { picker: null, busy: false, attach: (body) => body };
  const picker = (
    <EvidencePicker
      id={`hr-${attachment.key}`}
      label={attachment.label}
      accept={attachment.accept ?? SUPPORT_TYPES}
      onChange={onChange}
      uploadPath={attachment.uploadPath}
    />
  );
  const attach = (prepared: unknown): unknown =>
    typeof prepared === 'object' && prepared !== null
      ? { ...prepared, [attachment.key]: file.fileId }
      : prepared;
  return { picker, busy: file.busy, attach };
}
