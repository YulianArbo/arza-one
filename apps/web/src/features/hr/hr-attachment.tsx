'use client';

import { Button } from '@arza/ui';
import { useCallback, useEffect, useState, type JSX } from 'react';

import { EvidencePicker, type EvidenceState } from '../sst/evidence-picker';

// Soportes adjuntos en un formulario de Talento Humano (B51, E3 y E6.1): ausencias, formación,
// hojas de vida y el proceso disciplinario. Cada archivo se sube en la misma pantalla, pasa por el
// antivirus y solo cuando queda disponible viaja con el registro. Un soporte es opcional: sin
// archivo se envía null. Una lista de pruebas admite varios archivos y se envía como lista.

export interface HrAttachment {
  /** Campo del cuerpo que recibe el identificador del archivo. */
  readonly key: string;
  readonly label: string;
  readonly accept?: string;
  /** Dónde pedir el enlace de subida; por defecto, Archivos. */
  readonly uploadPath?: string;
  /** Con un máximo, es una lista de archivos (pruebas) y se envía como lista. */
  readonly max?: number;
}

/** PDF o imagen, como los soportes de la historia laboral. */
const SUPPORT_TYPES = 'application/pdf,image/jpeg,image/png';

export const ATTACHMENT_BUSY = 'Espere a que el antivirus termine de revisar el archivo.';

interface FilesState {
  readonly fileIds: readonly string[];
  readonly busy: boolean;
}

const EMPTY: FilesState = { fileIds: [], busy: false };

type Report = (key: string, state: FilesState) => void;

/** Un selector de la lista; avisa con su número. */
function Slot(props: {
  readonly attachment: HrAttachment;
  readonly slot: number;
  readonly onSlot: (slot: number, state: EvidenceState) => void;
}): JSX.Element {
  const { slot, onSlot } = props;
  const onChange = useCallback(
    (state: EvidenceState) => {
      onSlot(slot, state);
    },
    [slot, onSlot],
  );
  const { key } = props.attachment;
  return (
    <EvidencePicker
      id={slot === 0 ? `hr-${key}` : `hr-${key}-${String(slot)}`}
      label={`Archivo ${String(slot + 1)}`}
      accept={props.attachment.accept ?? SUPPORT_TYPES}
      uploadPath={props.attachment.uploadPath}
      onChange={onChange}
    />
  );
}

/** Una lista de pruebas: un selector por archivo y un botón para agregar otro. */
function EvidenceList(props: {
  readonly attachment: HrAttachment;
  readonly max: number;
  readonly report: Report;
}): JSX.Element {
  const [slots, setSlots] = useState<readonly EvidenceState[]>([{ fileId: null, busy: false }]);
  const onSlot = useCallback((slot: number, state: EvidenceState) => {
    setSlots((current) => current.map((item, index) => (index === slot ? state : item)));
  }, []);
  const { report } = props;
  const { key, label } = props.attachment;
  useEffect(() => {
    report(key, {
      fileIds: slots.flatMap((item) => (item.fileId === null ? [] : [item.fileId])),
      busy: slots.some((item) => item.busy),
    });
  }, [key, slots, report]);
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium">{label}</legend>
      {slots.map((_, slot) => (
        <Slot key={slot} attachment={props.attachment} slot={slot} onSlot={onSlot} />
      ))}
      {slots.length >= props.max ? null : (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSlots((current) => [...current, { fileId: null, busy: false }]);
          }}
        >
          Agregar otro archivo
        </Button>
      )}
    </fieldset>
  );
}

/** Un soporte de un solo archivo. */
function SinglePicker(props: {
  readonly attachment: HrAttachment;
  readonly report: Report;
}): JSX.Element {
  const { report } = props;
  const { key } = props.attachment;
  const onChange = useCallback(
    (state: EvidenceState) => {
      report(key, { fileIds: state.fileId === null ? [] : [state.fileId], busy: state.busy });
    },
    [key, report],
  );
  return (
    <EvidencePicker
      id={`hr-${key}`}
      label={props.attachment.label}
      accept={props.attachment.accept ?? SUPPORT_TYPES}
      uploadPath={props.attachment.uploadPath}
      onChange={onChange}
    />
  );
}

export interface AttachmentState {
  readonly pickers: JSX.Element[];
  /** El primer soporte que el antivirus todavía revisa, o null. */
  readonly busyKey: string | null;
  /** Agrega los archivos al cuerpo ya preparado. */
  readonly attach: (prepared: unknown) => unknown;
}

export function useAttachments(attachments: readonly HrAttachment[]): AttachmentState {
  const [states, setStates] = useState<Readonly<Record<string, FilesState>>>({});
  const report = useCallback<Report>((key, state) => {
    setStates((current) => ({ ...current, [key]: state }));
  }, []);
  const pickers = attachments.map((item) =>
    item.max === undefined ? (
      <SinglePicker key={item.key} attachment={item} report={report} />
    ) : (
      <EvidenceList key={item.key} attachment={item} max={item.max} report={report} />
    ),
  );
  const busyKey = attachments.find((item) => states[item.key]?.busy === true)?.key ?? null;
  const attach = (prepared: unknown): unknown => {
    if (typeof prepared !== 'object' || prepared === null) return prepared;
    const files = attachments.map((item) => {
      const ids = (states[item.key] ?? EMPTY).fileIds;
      return [item.key, item.max === undefined ? (ids[0] ?? null) : ids];
    });
    return { ...prepared, ...Object.fromEntries(files) };
  };
  return { pickers, busyKey, attach };
}
