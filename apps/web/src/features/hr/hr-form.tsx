'use client';

import { Checkbox, FormField, SelectField, TextareaField } from '@arza/ui';
import type { QueryKey } from '@tanstack/react-query';
import { useState, type JSX, type ReactNode } from 'react';
import type { z } from 'zod';

import { FormSummary } from '../../components/form-summary';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { problemsOf } from '../finance/ledger-ui';
import { ATTACHMENT_BUSY, useAttachments, type HrAttachment } from './hr-attachment';
import { useHrAction } from './hr-queries';

export interface HrField {
  readonly key: string;
  readonly label: string;
  /** «textarea» para textos largos; «checkboxes» elige varias opciones (B51, E6.1). */
  readonly type?: 'text' | 'date' | 'email' | 'number' | 'textarea' | 'checkboxes' | 'time';
  readonly options?: readonly { readonly value: string; readonly label: string }[];
  readonly value?: string;
}

/** Valor de texto del formulario; los archivos no se convierten a cadena. */
function fieldValue(form: FormData, key: string): string {
  const entry = form.get(key);
  return typeof entry === 'string' ? entry : '';
}

/** Las opciones marcadas de una lista de casillas, una por línea. */
function checkedValues(form: FormData, key: string): string {
  return form
    .getAll(key)
    .filter((entry): entry is string => typeof entry === 'string')
    .join('\n');
}

function formValues(form: FormData, fields: readonly HrField[]): Record<string, string> {
  return Object.fromEntries(
    fields.map((field) => [
      field.key,
      field.type === 'checkboxes' ? checkedValues(form, field.key) : fieldValue(form, field.key),
    ]),
  );
}

/** Casillas para elegir varias opciones; el error se anuncia con el grupo. */
function HrCheckboxes(props: { readonly field: HrField; readonly error: string | null }) {
  const { key, label, options = [] } = props.field;
  return (
    <fieldset
      id={`hr-${key}`}
      className="flex flex-col gap-2"
      aria-invalid={props.error === null ? undefined : true}
      aria-describedby={props.error === null ? undefined : `hr-${key}-error`}
    >
      <legend className="text-sm font-medium">{label}</legend>
      {options.map((option) => (
        <label key={option.value} className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox name={key} value={option.value} />
          {option.label}
        </label>
      ))}
      {props.error === null ? null : (
        <p id={`hr-${key}-error`} className="text-sm text-destructive">
          {props.error}
        </p>
      )}
    </fieldset>
  );
}

/** Campo de texto o lista según tenga opciones. */
function HrFieldControl(props: {
  readonly field: HrField;
  readonly error: string | null;
}): JSX.Element {
  const common = {
    id: `hr-${props.field.key}`,
    name: props.field.key,
    label: props.field.label,
    defaultValue: props.field.value ?? '',
  };
  if (props.field.type === 'checkboxes') return <HrCheckboxes {...props} />;
  if (props.field.type === 'textarea') return <TextareaField {...common} error={props.error} />;
  if (props.field.options === undefined) {
    return <FormField {...common} type={props.field.type ?? 'text'} error={props.error} />;
  }
  return (
    <SelectField
      {...common}
      error={props.error ?? undefined}
      options={[{ value: '', label: 'Seleccione…' }, ...props.field.options]}
    />
  );
}

interface HrFormProps<T> {
  readonly fields: readonly HrField[];
  readonly children?: ReactNode;
  /** Soporte que se sube en la misma pantalla (B51, E3). */
  readonly attachment?: HrAttachment | undefined;
  /** Varios soportes o listas de pruebas (B51, E6.1). */
  readonly attachments?: readonly HrAttachment[] | undefined;
  readonly schema: z.ZodType<T>;
  readonly prepare?: (values: Record<string, string>) => unknown;
  /** `idempotencyKey` es el mismo en los reintentos de un envío y cambia tras cada envío exitoso. */
  readonly run: (input: T, csrfToken: string, idempotencyKey: string) => Promise<unknown>;
  readonly label: string;
  readonly onDone: () => void;
  readonly refresh?: readonly QueryKey[];
}

/** Valida y envía; con un archivo todavía en el antivirus, pide esperar. */
function useHrSubmit<T>(props: HrFormProps<T>) {
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [key, setKey] = useState(() => crypto.randomUUID());
  const action = useHrAction<T>(
    (input, csrfToken) => props.run(input, csrfToken, key),
    () => {
      setKey(crypto.randomUUID());
      props.onDone();
    },
    props.refresh,
  );
  const attachment = useAttachments(attachmentsOf(props));
  const submit = (form: HTMLFormElement): void => {
    if (attachment.busyKey !== null) {
      setProblems({ [attachment.busyKey]: ATTACHMENT_BUSY });
      return;
    }
    const values = formValues(new FormData(form), props.fields);
    const input = props.schema.safeParse(attachment.attach(props.prepare?.(values) ?? values));
    setProblems(input.success ? {} : problemsOf(input.error));
    if (input.success) action.execute(input.data);
  };
  return { problems, action, pickers: attachment.pickers, submit };
}

function attachmentsOf<T>(props: HrFormProps<T>): readonly HrAttachment[] {
  return [
    ...(props.attachment === undefined ? [] : [props.attachment]),
    ...(props.attachments ?? []),
  ];
}

function summaryFields(list: readonly HrField[], extra: readonly HrAttachment[]) {
  return [...list, ...extra].map(({ key, label }) => ({ field: key, id: `hr-${key}`, label }));
}

export function HrForm<T>(props: HrFormProps<T>): JSX.Element {
  const { problems, action, pickers, submit } = useHrSubmit(props);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(event.currentTarget);
      }}
    >
      <FormSummary problems={problems} fields={summaryFields(props.fields, attachmentsOf(props))} />
      {props.fields.map((field) => (
        <HrFieldControl key={field.key} field={field} error={problems[field.key] ?? null} />
      ))}
      {pickers}
      {props.children}
      {action.error === null ? null : <FormError error={action.error} />}
      <SubmitButton pending={action.pending} pendingLabel="Guardando…" label={props.label} />
      {action.dialog}
    </form>
  );
}
