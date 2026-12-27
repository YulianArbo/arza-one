'use client';

import { VERIFICATION_STATUS, type HrRef, type VerificationStatus } from '@arza/contracts';
import { useState, type JSX, type ReactNode } from 'react';
import type { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { NewRecord } from '../finance/ledger-ui';
import { HrActionButton, HrList, HrSection } from './hr-dialog';
import { HrForm, type HrField } from './hr-form';
import {
  keepSupport,
  OpenRecordSupport,
  SUPPORT_LABEL,
  type SectionContext,
} from './record-section';

// Filas de una sección de la ficha (B52): estudios, experiencia, referencias. Cada fila se agrega, se
// cambia o se quita; la sección se guarda completa con la versión que se vio.

export interface Row {
  readonly id: string;
  readonly support_file_id?: string | null;
}

export interface RowsProps<T extends Row> {
  readonly id: string;
  readonly title: string;
  /** «estudio», «experiencia»… */
  readonly noun: string;
  readonly empty: string;
  readonly editable: boolean;
  readonly schema: z.ZodType<T>;
  readonly rows: readonly T[];
  readonly nameOf: (row: T) => string;
  readonly fields: (row: T | null) => readonly HrField[];
  readonly prepare: (values: Record<string, string>) => Record<string, unknown>;
  readonly store: (rows: T[], csrfToken: string) => Promise<unknown>;
  readonly describe: (row: T) => ReactNode;
  /** Línea propia de la persona, como quién verificó la fila. */
  readonly status?: (row: T) => ReactNode;
  readonly actions?: (row: T) => ReactNode;
  readonly withSupport: boolean;
  readonly note?: string;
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
    <div className="flex flex-wrap gap-2">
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
          run={(csrfToken) =>
            props.store(
              rows.filter((item) => item.id !== row.id),
              csrfToken,
            )
          }
        />
      ) : null}
    </div>
  );
}

export function RecordRows<T extends Row>(props: RowsProps<T>): JSX.Element {
  return (
    <HrSection id={props.id} title={props.title}>
      {props.note === undefined ? null : <p>{props.note}</p>}
      <NewRecord
        allowed={props.editable}
        label={`Agregar ${props.noun}`}
        title={`Agregar ${props.noun}`}
        description="El asterisco marca lo obligatorio."
      >
        {(close) => <RowForm {...props} row={null} onDone={close} />}
      </NewRecord>
      <HrList
        items={props.rows}
        empty={props.empty}
        keyOf={(row) => row.id}
        render={(row) => (
          <>
            <div className="min-w-0 flex-1">
              {props.describe(row)}
              {props.status?.(row)}
            </div>
            <RowButtons {...props} row={row} />
          </>
        )}
      />
    </HrSection>
  );
}

export interface Verifiable extends Row {
  readonly support_file_id: string | null;
  readonly verification: VerificationStatus;
  readonly verified_by: HrRef | null;
  readonly verified_on: string | null;
}

export function VerificationLine({ row }: { readonly row: Verifiable }): JSX.Element {
  const by =
    row.verified_by === null || row.verified_on === null
      ? ''
      : ` por ${row.verified_by.name} el ${formatDate(row.verified_on)}`;
  return (
    <p className="text-sm">
      {VERIFICATION_STATUS[row.verification]}
      {by}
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
  | 'fields'
  | 'prepare'
  | 'withSupport'
  | 'describe'
>;

/** La fila como se guarda, sin lo que calcula la API. */
export function without<T extends object, K extends keyof T & string>(
  row: T,
  keys: readonly K[],
): Omit<T, K> {
  const kept = Object.entries(row).filter(([key]) => !keys.some((name) => name === key));
  return Object.fromEntries(kept) as Omit<T, K>;
}
