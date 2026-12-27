'use client';

import { Button } from '@arza/ui';
import { useMutation } from '@tanstack/react-query';
import Image from 'next/image';
import { ImageUp, Trash2 } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type JSX, type Ref } from 'react';

import { FormError } from '../access/form-alert';
import { useFileSender } from '../files/send-file';
import { UploadProgress } from '../files/upload-progress';
import { imageLimit, imageProblem, type ImageRules } from './image-upload';
import { useImageUrl } from './media-queries';

// Imagen opcional dentro de un formulario: la del comunicado (B36A) y la de un proyecto o una
// noticia (B49, E6). Se sube al elegirla y el antivirus la revisa mientras se termina.

/** Vista previa del archivo elegido en este equipo, sin pedirlo otra vez a la API. */
function useLocalPreview(file: File | null): string | null {
  const url = useMemo(() => (file === null ? null : URL.createObjectURL(file)), [file]);
  useEffect(
    () => () => {
      if (url !== null) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

interface PickerProps {
  /** Ruta que entrega el enlace de subida. */
  readonly uploadsPath: string;
  /** Ruta de la imagen que el registro ya tiene; null si es nuevo. */
  readonly savedPath: string | null;
  readonly rules: ImageRules;
  readonly inputLabel: string;
  readonly fileId: string | null;
  readonly onChange: (fileId: string | null) => void;
}

function usePicker(props: PickerProps) {
  const { progress, send } = useFileSender(props.uploadsPath);
  const upload = useMutation({ mutationFn: send });
  const [chosen, setChosen] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const local = useLocalPreview(chosen);
  const showSaved = chosen === null && props.fileId !== null;
  const saved = useImageUrl(showSaved ? props.savedPath : null);
  const choose = (file: File | undefined): void => {
    if (file === undefined) return;
    const found = imageProblem(file, props.rules);
    setProblem(found);
    if (found !== null) return;
    setChosen(file);
    upload.mutate(file, { onSuccess: props.onChange });
  };
  const remove = (): void => {
    setChosen(null);
    upload.reset();
    props.onChange(null);
  };
  return { upload, progress, problem, preview: local ?? saved, choose, remove };
}

type Picker = ReturnType<typeof usePicker>;

function HiddenFileInput({
  ref,
  accept,
  label,
  onFile,
}: {
  readonly ref: Ref<HTMLInputElement>;
  readonly accept: string;
  readonly label: string;
  readonly onFile: (file: File | undefined) => void;
}): JSX.Element {
  const inputId = useId();
  return (
    <input
      ref={ref}
      id={inputId}
      type="file"
      accept={accept}
      hidden
      aria-label={label}
      onChange={(event) => {
        onFile(event.target.files?.[0]);
        event.target.value = '';
      }}
    />
  );
}

/** Elegir, cambiar o quitar la imagen; el campo de archivo queda oculto tras el botón. */
function PickerButtons(props: {
  readonly picker: Picker;
  readonly hasImage: boolean;
  readonly accept: string;
  readonly label: string;
}): JSX.Element {
  const { picker, hasImage } = props;
  const input = useRef<HTMLInputElement>(null);
  const busy = picker.upload.isPending;
  return (
    <div className="flex flex-wrap gap-2">
      <HiddenFileInput
        ref={input}
        accept={props.accept}
        label={props.label}
        onFile={picker.choose}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => {
          input.current?.click();
        }}
      >
        <ImageUp aria-hidden="true" />
        {busy ? 'Subiendo…' : hasImage ? 'Cambiar imagen' : 'Elegir imagen'}
      </Button>
      {hasImage ? (
        <Button type="button" variant="outline" size="sm" onClick={picker.remove}>
          <Trash2 aria-hidden="true" />
          Quitar imagen
        </Button>
      ) : null}
    </div>
  );
}

export function FormImagePicker(props: PickerProps): JSX.Element {
  const picker = usePicker(props);
  const hasImage = props.fileId !== null || picker.upload.isPending;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Imagen (opcional)</legend>
      <p className="text-xs text-muted-foreground">
        {props.rules.typesLabel} de hasta {imageLimit(props.rules)}.
      </p>
      {picker.preview === null ? null : (
        <Image
          src={picker.preview}
          alt=""
          width={480}
          height={320}
          unoptimized
          className="h-auto max-h-40 w-auto self-start rounded-lg border"
        />
      )}
      <PickerButtons
        picker={picker}
        hasImage={hasImage}
        accept={props.rules.types.join(',')}
        label={props.inputLabel}
      />
      <UploadProgress percent={picker.progress} />
      {picker.problem === null ? null : (
        <p className="text-sm text-destructive">{picker.problem}</p>
      )}
      {picker.upload.error === null ? null : <FormError error={picker.upload.error} />}
    </fieldset>
  );
}
