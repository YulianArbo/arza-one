'use client';

import { Button } from '@arza/ui';
import type { QueryKey } from '@tanstack/react-query';
import { useState, type JSX } from 'react';
import type { z } from 'zod';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { FormError } from '../access/form-alert';
import { NewRecord } from '../finance/ledger-ui';
import type { HrAttachment } from './hr-attachment';
import { HrForm, type HrField } from './hr-form';
import { useHrAction } from './hr-queries';

// Piezas comunes de las pantallas de Talento humano del B36: un botón que abre un formulario en un
// diálogo y un botón de una acción directa (aprobar, retirar), ambos con su error en español.

/** Opciones de una lista a partir de sus etiquetas. */
export function optionsOf(
  labels: Readonly<Record<string, string>>,
): { readonly value: string; readonly label: string }[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

/** Texto vacío como nulo. */
export function orNull(value: string | undefined): string | null {
  return value === undefined || value.trim() === '' ? null : value;
}

interface HrDialogFormProps<T> {
  readonly allowed: boolean;
  readonly label: string;
  readonly title: string;
  readonly description: string;
  readonly fields: readonly HrField[];
  /** Soporte que se sube en la misma pantalla (B51, E3). */
  readonly attachment?: HrAttachment;
  readonly attachments?: readonly HrAttachment[];
  readonly schema: z.ZodType<T>;
  readonly prepare?: (values: Record<string, string>) => unknown;
  /** Recibe la llave de idempotencia del formulario, nueva en cada apertura y tras cada envío. */
  readonly run: (input: T, csrfToken: string, idempotencyKey: string) => Promise<unknown>;
  readonly submitLabel: string;
  readonly refresh?: readonly QueryKey[];
  /** Nombre accesible del botón cuando su texto se repite en una lista. */
  readonly ariaLabel?: string;
  /** «outline» cuando la pantalla ya tiene otra acción principal (una sola, B22A). */
  readonly variant?: 'primary' | 'outline';
}

/** Botón que abre un formulario en un diálogo; no se muestra si no está permitido. */
export function HrDialogForm<T>(props: HrDialogFormProps<T>): JSX.Element | null {
  return (
    <NewRecord
      allowed={props.allowed}
      label={props.label}
      title={props.title}
      description={props.description}
      {...(props.ariaLabel === undefined ? {} : { ariaLabel: props.ariaLabel })}
      {...(props.variant === undefined ? {} : { variant: props.variant })}
    >
      {(close) => (
        <HrForm
          fields={props.fields}
          attachment={props.attachment}
          attachments={props.attachments}
          schema={props.schema}
          {...(props.prepare === undefined ? {} : { prepare: props.prepare })}
          run={props.run}
          label={props.submitLabel}
          onDone={close}
          {...(props.refresh === undefined ? {} : { refresh: props.refresh })}
        />
      )}
    </NewRecord>
  );
}

interface HrActionButtonProps {
  readonly label: string;
  readonly pendingLabel: string;
  readonly ariaLabel?: string;
  readonly run: (csrfToken: string) => Promise<unknown>;
  readonly refresh?: readonly QueryKey[];
  /** «primary» en la acción que sigue dentro de una fila abierta (D4, 29/12/2026). */
  readonly variant?: 'primary' | 'outline';
  /** Pide confirmar antes, nombrando lo que se quita (28/12/2026). */
  readonly confirm?: {
    readonly title: string;
    readonly description: string;
    readonly confirmLabel: string;
  };
}

interface RunButtonProps extends Omit<HrActionButtonProps, 'run' | 'refresh'> {
  readonly done: boolean;
  readonly pending: boolean;
  readonly failed: boolean;
  readonly onRun: () => void;
}

/** El botón de la acción; con `confirm`, pregunta antes. */
function RunButton(props: RunButtonProps): JSX.Element {
  const { label, ariaLabel, pendingLabel, pending, failed, done } = props;
  const state = { pending, failed, disabled: pending || done };
  if (props.confirm !== undefined) {
    return (
      <ConfirmActionButton
        {...props.confirm}
        {...state}
        {...{ label, ariaLabel, pendingLabel }}
        size="sm"
        onConfirm={props.onRun}
      />
    );
  }
  return (
    <Button
      type="button"
      size="sm"
      variant={props.variant ?? 'outline'}
      aria-label={ariaLabel}
      action={label}
      done={done}
      {...state}
      onClick={props.onRun}
    >
      {pending ? pendingLabel : label}
    </Button>
  );
}

/** Botón de una acción directa sobre un registro, con su error. */
export function HrActionButton(props: HrActionButtonProps): JSX.Element {
  const [done, setDone] = useState(false);
  const action = useHrAction<undefined>(
    (_input, csrfToken) => props.run(csrfToken),
    () => {
      setDone(true);
    },
    props.refresh,
  );
  return (
    <div className="flex flex-col items-start gap-1">
      <RunButton
        {...props}
        done={done}
        pending={action.pending}
        failed={action.error !== null}
        onRun={() => {
          action.execute(undefined);
        }}
      />
      {action.error === null ? null : <FormError error={action.error} />}
      {action.dialog}
    </div>
  );
}

/** Lista simple con su texto cuando está vacía. */
export function HrList<T>(props: {
  readonly items: readonly T[];
  readonly empty: string;
  readonly render: (item: T) => JSX.Element;
  readonly keyOf: (item: T) => string;
}): JSX.Element {
  if (props.items.length === 0) return <p className="text-muted-foreground">{props.empty}</p>;
  return (
    <ul className="divide-y rounded-md border">
      {props.items.map((item) => (
        <li
          key={props.keyOf(item)}
          className="flex flex-wrap items-start justify-between gap-3 p-3"
        >
          {props.render(item)}
        </li>
      ))}
    </ul>
  );
}

/** Sección con título accesible. */
export function HrSection(props: {
  readonly id: string;
  readonly title: string;
  readonly children: React.ReactNode;
}): JSX.Element {
  return (
    <section aria-labelledby={`${props.id}-title`} className="space-y-3">
      <h2 id={`${props.id}-title`} className="text-section font-semibold">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}
