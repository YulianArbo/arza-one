'use client';

import { IMAGE_ERROR_CODES } from '@arza/contracts';
import { Avatar, Button } from '@arza/ui';
import { ImageUp, Trash2 } from 'lucide-react';
import { useId, useRef, useState, type JSX } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { ApiError } from '../../lib/api/api-error';
import { FormError } from '../access/form-alert';
import { UploadProgress } from '../files/upload-progress';
import { imageProblem, useImageRemoval, useImageUpload, type ImageTarget } from './image-upload';
import { useImageUrl } from './media-queries';

// Foto o logo con su vista previa (B22A): elegir una imagen, que se sube, pasa por el antivirus y
// queda guardada; o quitarla para volver a las iniciales.

interface ImageFieldProps {
  readonly target: ImageTarget;
  /** Nombre de la persona o de la empresa: sus iniciales cuando no hay imagen. */
  readonly name: string;
  readonly hasImage: boolean;
  /** «foto» o «logo», para los textos. */
  readonly noun: 'foto' | 'logo';
  readonly editable: boolean;
}

export interface FieldState extends ReturnType<typeof useImageUpload> {
  readonly removal: ReturnType<typeof useImageRemoval>;
  readonly choose: (file: File | undefined) => void;
  readonly error: Error | null;
}

export function useImageField(target: ImageTarget): FieldState {
  const { upload, progress } = useImageUpload(target);
  const removal = useImageRemoval(target);
  const [problem, setProblem] = useState<string | null>(null);
  const choose = (file: File | undefined): void => {
    if (file === undefined) return;
    const found = imageProblem(file);
    setProblem(found);
    removal.reset();
    if (found === null) upload.mutate(file);
  };
  const error =
    problem === null
      ? (upload.error ?? removal.error)
      : new ApiError(IMAGE_ERROR_CODES.invalid, problem, 0);
  return { upload, progress, removal, choose, error };
}

/** Botón que abre el selector de archivos del equipo; el campo de archivo queda oculto. */
function ChooseButton(props: {
  readonly noun: 'foto' | 'logo';
  readonly state: FieldState;
  readonly busy: boolean;
}): JSX.Element {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg"
        // Oculto del todo: se usa con el botón visible, que es el único control para el teclado.
        hidden
        aria-label={`Elegir ${props.noun === 'foto' ? 'la foto' : 'el logo'}`}
        onChange={(event) => {
          props.state.choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={props.busy}
        onClick={() => {
          input.current?.click();
        }}
      >
        <ImageUp aria-hidden="true" />
        {props.state.upload.isPending ? 'Subiendo y revisando…' : `Elegir ${props.noun}`}
      </Button>
    </>
  );
}

interface ActionsProps extends Pick<ImageFieldProps, 'noun' | 'hasImage'> {
  readonly state: FieldState;
}

function RemoveButton(props: { readonly busy: boolean; readonly onRemove: () => void }) {
  return (
    <Button type="button" variant="ghost" size="sm" disabled={props.busy} onClick={props.onRemove}>
      <Trash2 aria-hidden="true" />
      Quitar
    </Button>
  );
}

/** «Elegir…» y, si hay imagen, «Quitar»; con `confirm`, quitarla pide confirmación antes. */
export function ImageActions(
  props: ActionsProps & {
    readonly confirm?: { readonly title: string; readonly description: string };
  },
): JSX.Element {
  const { upload, removal } = props.state;
  const busy = upload.isPending || removal.isPending;
  const remove = (): void => {
    removal.mutate();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ChooseButton noun={props.noun} state={props.state} busy={busy} />
      {!props.hasImage ? null : props.confirm === undefined ? (
        <RemoveButton busy={busy} onRemove={remove} />
      ) : (
        <ConfirmActionButton
          {...props.confirm}
          label="Quitar"
          confirmLabel="Sí, quitar"
          size="sm"
          disabled={busy}
          onConfirm={remove}
        />
      )}
    </div>
  );
}

type NotesProps = ActionsProps & Pick<ImageFieldProps, 'editable'>;

/** Qué se muestra y qué imágenes sirven. */
export function ImageHelp(props: Omit<NotesProps, 'state'>): JSX.Element {
  return (
    <>
      {props.hasImage
        ? `Así se ve su ${props.noun}.`
        : `Todavía no hay ${props.noun}; se muestran las iniciales.`}
      {props.editable ? ' PNG o JPG de hasta 2 MB; pasa por el antivirus antes de usarse.' : null}
    </>
  );
}

/** Avance de la subida, error y aviso de que quedó guardada. */
export function ImageStatus({ state, noun, editable }: NotesProps): JSX.Element {
  return (
    <>
      <UploadProgress percent={state.progress} />
      {editable && state.error !== null ? <FormError error={state.error} /> : null}
      <p role="status" className="sr-only">
        {state.upload.isSuccess ? SAVED[noun] : ''}
      </p>
    </>
  );
}

const SAVED = { foto: 'Foto guardada.', logo: 'Logo guardado.' } as const;

export function ImageField(props: ImageFieldProps): JSX.Element {
  const src = useImageUrl(props.hasImage ? (props.target.view ?? props.target.image) : null);
  const state = useImageField(props.target);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <Avatar name={props.name} src={src} size="lg" />
        <p className="text-sm text-muted-foreground">
          <ImageHelp {...props} />
        </p>
      </div>
      {props.editable ? <ImageActions {...props} state={state} /> : null}
      <ImageStatus {...props} state={state} />
    </div>
  );
}
