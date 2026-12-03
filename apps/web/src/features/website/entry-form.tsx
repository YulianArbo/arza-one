'use client';

import {
  MAX_SITE_IMAGE_BYTES,
  NEWS_CATEGORIES,
  SITE_IMAGE_TYPES,
  newsCategorySchema,
  type Entry,
  type EntryKind,
} from '@arza/contracts';
import { DialogFooter, FormField, SelectField, TextareaField } from '@arza/ui';
import { useCallback, useState, type JSX, type SubmitEvent } from 'react';

import { FormSummary } from '../../components/form-summary';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { FormImagePicker } from '../media/form-image-picker';
import type { ImageRules } from '../media/image-upload';
import { EntryClientFields } from './entry-client-fields';
import { ENTRIES_PATH, useSaveEntry } from './entry-queries';
import { entryRequest, entryValues, type EntryValues } from './entry-values';
import { BODY_HELP, ENTRY_PUBLIC_PATHS } from './labels';

// Formulario de un proyecto o una noticia del sitio (B49, E6). Siempre guarda un borrador: otra
// persona lo aprueba y lo publica.

const IMAGE_RULES: ImageRules = {
  types: SITE_IMAGE_TYPES,
  maxBytes: MAX_SITE_IMAGE_BYTES,
  typesLabel: 'PNG, JPG o WebP',
};

const CATEGORY_OPTIONS = Object.entries(NEWS_CATEGORIES).map(([value, label]) => ({
  value,
  label,
}));

const SUMMARY_FIELDS = [
  { field: 'title', id: 'contenido-titulo', label: 'Título' },
  { field: 'slug', id: 'contenido-direccion', label: 'Dirección' },
  { field: 'summary', id: 'contenido-resumen', label: 'Resumen' },
  { field: 'body', id: 'contenido-texto', label: 'Texto' },
  { field: 'sort_order', id: 'contenido-orden', label: 'Orden' },
  { field: 'image_alt', id: 'contenido-imagen-texto', label: 'Descripción de la imagen' },
  { field: 'client_party_id', id: 'contenido-empresa', label: 'Empresa cliente' },
  { field: 'client_authorized_on', id: 'contenido-autorizado', label: 'Fecha de la autorización' },
];

interface FieldsProps {
  readonly kind: EntryKind;
  readonly values: EntryValues;
  readonly problems: Readonly<Record<string, string>>;
  readonly change: (patch: Partial<EntryValues>) => void;
}

function LineField(
  props: FieldsProps & {
    readonly name: 'title' | 'slug' | 'sort_order' | 'image_alt';
    readonly id: string;
    readonly label: string;
    readonly hint?: string;
  },
): JSX.Element {
  return (
    <FormField
      id={props.id}
      label={props.label}
      {...(props.hint === undefined ? {} : { hint: props.hint })}
      {...(props.name === 'sort_order' ? { inputMode: 'numeric' as const } : {})}
      value={props.values[props.name]}
      error={props.problems[props.name] ?? null}
      onChange={(event) => {
        props.change({ [props.name]: event.target.value });
      }}
    />
  );
}

function TextFields({ kind, values, problems, change }: FieldsProps): JSX.Element {
  return (
    <>
      <TextareaField
        id="contenido-resumen"
        label="Resumen"
        hint={
          kind === 'faq'
            ? 'La respuesta corta que muestra el chat. Hasta 300 caracteres.'
            : 'Se ve en la lista y en la portada. Hasta 300 caracteres.'
        }
        rows={3}
        value={values.summary}
        error={problems['summary'] ?? null}
        onChange={(event) => {
          change({ summary: event.target.value });
        }}
      />
      <TextareaField
        id="contenido-texto"
        label="Texto"
        rows={10}
        hint={BODY_HELP}
        value={values.body}
        error={problems['body'] ?? null}
        onChange={(event) => {
          change({ body: event.target.value });
        }}
      />
    </>
  );
}

function TitleField(props: FieldsProps): JSX.Element {
  const hint = 'La pregunta, como la haría un visitante.';
  return (
    <LineField
      {...props}
      name="title"
      id="contenido-titulo"
      label="Título"
      {...(props.kind === 'faq' ? { hint } : {})}
    />
  );
}

function MainFields(props: FieldsProps): JSX.Element {
  const { kind, values, change } = props;
  return (
    <>
      <TitleField {...props} />
      <LineField
        {...props}
        name="slug"
        id="contenido-direccion"
        label="Dirección (opcional)"
        hint={`Se verá en ${ENTRY_PUBLIC_PATHS[kind]}/… Vacía, se arma con el título.`}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {kind === 'news' ? (
          <SelectField
            id="contenido-clase"
            label="Clase de noticia"
            options={CATEGORY_OPTIONS}
            value={values.category}
            onChange={(event) => {
              change({ category: newsCategorySchema.parse(event.target.value) });
            }}
          />
        ) : null}
        <LineField
          {...props}
          name="sort_order"
          id="contenido-orden"
          label="Orden"
          hint="El menor va primero; con el mismo número, el más reciente."
        />
      </div>
      <TextFields {...props} />
    </>
  );
}

function ImageFields(props: FieldsProps & { readonly entry: Entry | null }): JSX.Element {
  const { entry, values, change } = props;
  return (
    <>
      <FormImagePicker
        uploadsPath={`${ENTRIES_PATH}/uploads`}
        savedPath={entry === null ? null : `${ENTRIES_PATH}/${entry.id}/image`}
        rules={IMAGE_RULES}
        inputLabel="Elegir la imagen principal"
        fileId={values.image_file_id}
        onChange={(image_file_id) => {
          change({ image_file_id });
        }}
      />
      {values.image_file_id === null ? null : (
        <LineField
          {...props}
          name="image_alt"
          id="contenido-imagen-texto"
          label="Descripción de la imagen"
          hint="La escuchan las personas que usan lector de pantalla."
        />
      )}
    </>
  );
}

function useEntryForm(kind: EntryKind, entry: Entry | null, onSaved: () => void) {
  const [values, setValues] = useState(() => entryValues(entry));
  const [problems, setProblems] = useState<Record<string, string>>({});
  const save = useSaveEntry(entry, onSaved);
  const change = useCallback((patch: Partial<EntryValues>) => {
    setValues((current) => ({ ...current, ...patch }));
  }, []);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const request = entryRequest(kind, values);
    setProblems(request.problems);
    if (request.body !== null) save.execute(request.body);
  };
  return { fields: { kind, values, problems, change }, save, submit };
}

export function EntryForm(props: {
  readonly kind: EntryKind;
  readonly entry: Entry | null;
  readonly onSaved: () => void;
}): JSX.Element {
  const { fields, save, submit } = useEntryForm(props.kind, props.entry, props.onSaved);
  const [attaching, setAttaching] = useState(false);
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <FormSummary problems={fields.problems} fields={SUMMARY_FIELDS} />
      {save.error === null ? null : <FormError error={save.error} />}
      <MainFields {...fields} />
      {props.kind === 'faq' ? null : <ImageFields {...fields} entry={props.entry} />}
      {props.kind === 'project' ? (
        <EntryClientFields {...fields} entry={props.entry} onBusy={setAttaching} />
      ) : null}
      <DialogFooter>
        <SubmitButton
          label="Guardar borrador"
          pendingLabel="Guardando…"
          pending={save.pending || attaching}
        />
      </DialogFooter>
      {save.dialog}
    </form>
  );
}
