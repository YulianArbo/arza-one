'use client';

import {
  BACKGROUND_RESULTS,
  BACKGROUND_SOURCES,
  backgroundCheckSchema,
  REFERENCE_RELATIONSHIPS,
  REFERENCE_RESULTS,
  REFERENCE_TYPES,
  referenceSchema,
  type BackgroundCheck,
  type EmployeeReference,
  type HrRef,
  type RecordSectionResponse,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { optionsOf } from './hr-dialog';
import type { HrField } from './hr-form';
import { RecordRows, without, type RowsDefinition } from './record-rows';
import { emptyToNull, RecordTab, useSaveSection, type SectionContext } from './record-section';

// Referencias y consulta de antecedentes de la ficha (B52): solo con el permiso de historia laboral.

type References = Extract<RecordSectionResponse, { section: 'references' }>;

function referenceFields(row: EmployeeReference | null): readonly HrField[] {
  return [
    { key: 'name', label: 'Nombre de la persona', value: row?.name ?? '' },
    { key: 'type', label: 'Tipo', options: optionsOf(REFERENCE_TYPES), value: row?.type ?? '' },
    {
      key: 'relationship',
      label: 'Relación con el colaborador',
      options: REFERENCE_RELATIONSHIPS.map((name) => ({ value: name, label: name })),
      allowText: true,
      hint: 'Elíjala de la lista; si no aparece, escríbala.',
      value: row?.relationship ?? '',
    },
    { key: 'phone', label: 'Teléfono', value: row?.phone ?? '' },
    {
      key: 'checked_on',
      label: 'Fecha de verificación',
      type: 'date',
      required: false,
      value: row?.checked_on ?? '',
    },
    {
      key: 'result',
      label: 'Resultado',
      required: false,
      options: optionsOf(REFERENCE_RESULTS),
      value: row?.result ?? '',
    },
    { key: 'note', label: 'Observación', required: false, value: row?.note ?? '' },
  ];
}

const REFERENCES: RowsDefinition<EmployeeReference> = {
  id: 'referencias',
  title: 'Referencias',
  noun: 'referencia',
  article: 'la',
  empty: 'No hay referencias registradas.',
  schema: referenceSchema,
  nameOf: (row) => row.name,
  fields: referenceFields,
  prepare: (values) => emptyToNull(values, ['checked_on', 'result', 'note']),
  withSupport: false,
  detail: (row) => `${REFERENCE_TYPES[row.type]} · ${row.relationship} · ${row.phone}`,
  noteOf: (row) => row.note,
};

function backgroundFields(row: BackgroundCheck | null): readonly HrField[] {
  return [
    {
      key: 'source',
      label: 'Entidad consultada',
      options: optionsOf(BACKGROUND_SOURCES),
      value: row?.source ?? '',
    },
    {
      key: 'checked_on',
      label: 'Fecha de la consulta',
      type: 'date',
      value: row?.checked_on ?? '',
    },
    {
      key: 'result',
      label: 'Resultado',
      options: optionsOf(BACKGROUND_RESULTS),
      value: row?.result ?? '',
    },
    {
      key: 'note',
      label: 'Observación (obligatoria si hay anotaciones)',
      required: false,
      value: row?.note ?? '',
    },
  ];
}

const BACKGROUND: RowsDefinition<BackgroundCheck> = {
  id: 'antecedentes',
  title: 'Consulta de antecedentes',
  noun: 'consulta',
  article: 'la',
  empty: 'No hay consultas registradas.',
  note: 'Consulte en la página oficial de cada entidad y registre solo el resultado. No le pida el certificado a la persona (Decreto 019 de 2012, artículos 93 y 94).',
  schema: backgroundCheckSchema,
  nameOf: (row) => `${BACKGROUND_SOURCES[row.source]} del ${formatDate(row.checked_on)}`,
  fields: backgroundFields,
  prepare: (values) => emptyToNull(values, ['note']),
  withSupport: false,
  titleOf: (row) => BACKGROUND_SOURCES[row.source],
  detail: (row) => `Consulta del ${formatDate(row.checked_on)}`,
  noteOf: (row) => row.note,
};

interface Checked {
  readonly checked_on: string | null;
  readonly checked_by: HrRef | null;
}

/** «Verificado el 01/12/2026 por Líder de Talento». */
function CheckLine({ row }: { readonly row: Checked | undefined }): JSX.Element | null {
  if (row === undefined || row.checked_on === null) return null;
  const by = row.checked_by === null ? '' : ` por ${row.checked_by.name}`;
  return (
    <p>
      Verificado el {formatDate(row.checked_on)}
      {by}
    </p>
  );
}

const REFERENCE_TONE = {
  confirmed: 'success',
  no_answer: 'warning',
  negative: 'destructive',
} as const;

function ReferenceBadge({ row }: { readonly row: EmployeeReference }): JSX.Element {
  if (row.result === null) return <Badge tone="warning">Sin verificar</Badge>;
  return <Badge tone={REFERENCE_TONE[row.result]}>{REFERENCE_RESULTS[row.result]}</Badge>;
}

function BackgroundBadge({ row }: { readonly row: BackgroundCheck }): JSX.Element {
  return (
    <Badge tone={row.result === 'clear' ? 'success' : 'warning'}>
      {BACKGROUND_RESULTS[row.result]}
    </Badge>
  );
}

function ReferenceSections(props: {
  readonly context: SectionContext;
  readonly record: References;
}): JSX.Element {
  const { context, record } = props;
  const { references, background } = record.data;
  const save = useSaveSection(context.employeeId);
  const stored = {
    references: references.map((row) => without(row, ['checked_by'])),
    background: background.map((row) => without(row, ['checked_by'])),
  };
  const store = (change: Partial<typeof stored>, csrfToken: string) =>
    save({ section: 'references', data: { ...stored, ...change } }, record.version, csrfToken);
  return (
    <div className="flex flex-col gap-8">
      <RecordRows
        {...REFERENCES}
        editable={context.editable}
        rows={stored.references}
        store={(rows, csrfToken) => store({ references: rows }, csrfToken)}
        lead
        markOf={(row) => JSON.stringify(row)}
        status={(row) => <ReferenceBadge row={row} />}
        line={({ id }) => <CheckLine row={references.find((row) => row.id === id)} />}
      />
      <RecordRows
        {...BACKGROUND}
        editable={context.editable}
        rows={stored.background}
        store={(rows, csrfToken) => store({ background: rows }, csrfToken)}
        markOf={(row) => JSON.stringify(row)}
        status={(row) => <BackgroundBadge row={row} />}
        line={({ id }) => <CheckLine row={background.find((row) => row.id === id)} />}
      />
    </div>
  );
}

export function ReferencesTab(context: SectionContext): JSX.Element {
  return (
    <RecordTab employeeId={context.employeeId} section="references">
      {(record) => <ReferenceSections context={context} record={record} />}
    </RecordTab>
  );
}
