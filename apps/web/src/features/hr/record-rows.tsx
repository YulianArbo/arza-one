'use client';

import { VERIFICATION_STATUS, type HrRef, type VerificationStatus } from '@arza/contracts';
import { Badge } from '@arza/ui';
import { useState, type JSX, type ReactNode } from 'react';
import type { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { NewRecord } from '../finance/ledger-ui';
import { HrBlock, HrNote, HrRows, RowActions } from './hr-block';
import { HrActionButton } from './hr-dialog';
import { HrForm, type HrField } from './hr-form';
import {
  keepSupport,
  OpenRecordSupport,
  SUPPORT_LABEL,
  type SectionContext,
} from './record-section';

// Filas de una sección de la ficha (B52): estudios, experiencia, referencias. Cada fila se agrega, se
// cambia o se quita; la sección se guarda completa con la versión que se vio. Desde el 28/12/2026 la
// fila muestra nombre, detalle y estado, y al tocarla descubre su nota y sus acciones.

export interface Row {
  readonly id: string;
  readonly support_file_id?: string | null;
}

export interface RowsProps<T extends Row> {
  readonly id: string;
  readonly title: string;
  /** «estudio», «experiencia»… */
  readonly noun: string;
  readonly article: 'el' | 'la';
  readonly empty: string;
  readonly editable: boolean;
  readonly schema: z.ZodType<T>;
  readonly rows: readonly T[];
  /** Nombre de la fila; también el de sus botones. */
  readonly nameOf: (row: T) => string;
  /** Título visible, si es más corto que el nombre. */
  readonly titleOf?: (row: T) => string;
  readonly fields: (row: T | null) => readonly HrField[];
  readonly prepare: (values: Record<string, string>) => Record<string, unknown>;
  readonly store: (rows: T[], csrfToken: string) => Promise<unknown>;
  /** Lo que se lee sin abrir la fila, además de su nombre. */
  readonly detail: (row: T) => ReactNode;
  readonly noteOf?: (row: T) => string | null;
  /** Estado de la fila, a la derecha. */
  readonly status: (row: T) => ReactNode;
  /** Línea propia de la persona, como quién verificó la fila. */
  readonly line?: (row: T) => ReactNode;
  readonly actions?: (row: T) => ReactNode;
  /** Lo que se vigila de la fila: cambia al guardarla o al verificarla. */
  readonly markOf: (row: T) => string;
  readonly withSupport: boolean;
  readonly note?: string;
  /** Es la primera lista de la pestaña: vacía, agregar es la acción que sigue (D4). */
  readonly lead?: boolean;
  /** Resumen entre el título y las filas. */
  readonly children?: ReactNode;
}

/** Formulario de una fila nueva o existente. */
function RowForm<T extends Row>(
  props: RowsProps<T> & { readonly row: T | null; readonly onDone: () => void },
): JSX.Element {
  const { row, rows } = props;
  const [id] = useState(() => row?.id ?? crypto.randomUUID());
  const schema = props.withSupport
    ? keepSupport(props.schema, row?.support_file_id ?? null)
    : props.schema;
  return (
    <HrForm
      fields={props.fields(row)}
      schema={schema}
      prepare={(values) => ({ id, ...props.prepare(values) })}
      {...(props.withSupport
        ? { attachment: { key: 'support_file_id', label: SUPPORT_LABEL } }
        : {})}
      run={(input, csrfToken) => {
        const next =
          row === null ? [...rows, input] : rows.map((old) => (old.id === id ? input : old));
        return props.store(next, csrfToken);
      }}
      label={`Guardar ${props.noun}`}
      onDone={props.onDone}
    />
  );
}

function RowButtons<T extends Row>(props: RowsProps<T> & { readonly row: T }): JSX.Element {
  const { row, rows, noun } = props;
  const name = props.nameOf(row);
  return (
    <RowActions>
      {props.actions?.(row)}
      <NewRecord
        allowed={props.editable}
        variant="outline"
        label="Editar"
        ariaLabel={`Editar ${name}`}
        title={`Editar ${noun}`}
        description={props.withSupport ? 'Al cambiarlo, vuelve a quedar por revisar.' : name}
      >
        {(close) => <RowForm {...props} onDone={close} />}
      </NewRecord>
      {props.editable ? (
        <HrActionButton
          label="Quitar"
          pendingLabel="Quitando…"
          ariaLabel={`Quitar ${name}`}
          confirm={{
            title: `Quitar ${name}`,
            description: `Sale de la ficha al confirmar. Si después lo necesita, tendrá que agregar de nuevo ${props.article} ${noun}.`,
            confirmLabel: 'Sí, quitar',
          }}
          run={(csrfToken) =>
            props.store(
              rows.filter((item) => item.id !== row.id),
              csrfToken,
            )
          }
        />
      ) : null}
    </RowActions>
  );
}

function AddRow<T extends Row>(props: RowsProps<T>): JSX.Element {
  const next = props.lead === true && props.rows.length === 0;
  return (
    <NewRecord
      allowed={props.editable}
      variant={next ? 'primary' : 'outline'}
      label={`Agregar ${props.noun}`}
      title={`Agregar ${props.noun}`}
      description="El asterisco marca lo obligatorio."
    >
      {(close) => <RowForm {...props} row={null} onDone={close} />}
    </NewRecord>
  );
}

function RowContent<T extends Row>(props: RowsProps<T> & { readonly row: T }): JSX.Element {
  const { row } = props;
  const note = props.noteOf?.(row) ?? null;
  const line = props.line?.(row) ?? null;
  return (
    <>
      {line}
      {note === null ? null : <p>{note}</p>}
      <RowButtons {...props} />
    </>
  );
}

export function RecordRows<T extends Row>(props: RowsProps<T>): JSX.Element {
  return (
    <HrBlock id={props.id} title={props.title} action={<AddRow {...props} />}>
      {props.note === undefined ? null : <HrNote>{props.note}</HrNote>}
      {props.children}
      <HrRows
        label={props.title}
        items={props.rows}
        empty={props.empty}
        keyOf={(row) => row.id}
        rowOf={(row) => ({
          title: (props.titleOf ?? props.nameOf)(row),
          detail: props.detail(row),
          status: props.status(row),
          mark: props.markOf(row),
          content: <RowContent {...props} row={row} />,
        })}
      />
    </HrBlock>
  );
}

export interface Verifiable extends Row {
  readonly support_file_id: string | null;
  readonly verification: VerificationStatus;
  readonly verified_by: HrRef | null;
  readonly verified_on: string | null;
}

const VERIFICATION_TONE = {
  verified: 'success',
  in_review: 'warning',
  missing_support: 'destructive',
} as const;

export function VerificationBadge({ row }: { readonly row: Verifiable }): JSX.Element {
  return (
    <Badge tone={VERIFICATION_TONE[row.verification]}>
      {VERIFICATION_STATUS[row.verification]}
    </Badge>
  );
}

/** «Verificado por Líder de Talento el 01/12/2026»; sin verificar, lo dice la etiqueta. */
export function VerificationLine({ row }: { readonly row: Verifiable }): JSX.Element | null {
  if (row.verified_by === null || row.verified_on === null) return null;
  return (
    <p>
      {VERIFICATION_STATUS[row.verification]} por {row.verified_by.name} el{' '}
      {formatDate(row.verified_on)}
    </p>
  );
}

export function SupportActions(props: {
  readonly context: SectionContext;
  readonly section: 'studies' | 'experience';
  readonly version: number;
  readonly row: Verifiable;
  readonly name: string;
}): JSX.Element | null {
  const api = useApiClient();
  const { context, section, row, name } = props;
  if (row.support_file_id === null) return null;
  const verified = row.verification === 'verified';
  const path = `/v1/hr/employees/${context.employeeId}/record/${section}/${row.id}/actions/verify`;
  return (
    <>
      <OpenRecordSupport {...{ section, name }} employeeId={context.employeeId} item={row.id} />
      {context.editable ? (
        <HrActionButton
          key={row.verification}
          variant={verified ? 'outline' : 'primary'}
          label={verified ? 'Devolver a revisión' : 'Marcar verificado'}
          pendingLabel="Guardando…"
          ariaLabel={`${verified ? 'Devolver a revisión' : 'Marcar verificado'}: ${name}`}
          run={(csrfToken) =>
            api.post(path, { body: { verified: !verified }, csrfToken, version: props.version })
          }
        />
      ) : null}
    </>
  );
}

/** Lo propio de cada clase de fila, sin los datos de la persona. */
export type RowsDefinition<T extends Row> = Pick<
  RowsProps<T>,
  | 'id'
  | 'title'
  | 'noun'
  | 'empty'
  | 'note'
  | 'schema'
  | 'nameOf'
  | 'titleOf'
  | 'fields'
  | 'prepare'
  | 'withSupport'
  | 'article'
  | 'detail'
  | 'noteOf'
>;

/** La fila como se guarda, sin lo que calcula la API. */
export function without<T extends object, K extends keyof T & string>(
  row: T,
  keys: readonly K[],
): Omit<T, K> {
  const kept = Object.entries(row).filter(([key]) => !keys.some((name) => name === key));
  return Object.fromEntries(kept) as Omit<T, K>;
}
