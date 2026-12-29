'use client';

import {
  CHECK_RESULTS,
  formDataSchema,
  type FormDataMode,
  type FormDefinition,
  type FormField,
} from '@arza/contracts';
import type { JSX } from 'react';

import { FormSummary } from '../../components/form-summary';
import { RecordTable, plainRow } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { HrBlock } from '../hr/hr-block';
import { checklistOf, FieldInput, tableOf } from './form-inputs';

// El formato completo, sección por sección (B20): para diligenciarlo o, ya enviado, para leerlo.
// La validación es la misma de la API, con los campos de la versión del formato del registro.

export type FormValues = Record<string, unknown>;

/** Problemas de los datos por nombre interno del campo; vacío si todo está bien. */
export function problemsOf(
  definition: FormDefinition,
  values: FormValues,
  mode: FormDataMode,
): Record<string, string> {
  const parsed = formDataSchema(definition, mode).safeParse(values);
  if (parsed.success) return {};
  const problems: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '');
    problems[key] ??= issue.code === 'custom' ? issue.message : 'Revise este campo.';
  }
  return problems;
}

interface FormSheetProps {
  readonly definition: FormDefinition;
  readonly values: FormValues;
  readonly problems: Readonly<Record<string, string>>;
  readonly onChange: (values: FormValues) => void;
}

/** El formato para diligenciar. */
export function FormSheet({ definition, values, problems, onChange }: FormSheetProps): JSX.Element {
  const fields = definition.sections.flatMap((section) =>
    section.fields.map((field) => ({
      field: field.key,
      id: `campo-${field.key}`,
      label: field.label,
    })),
  );
  return (
    <div className="flex flex-col gap-6">
      <FormSummary problems={problems} fields={fields} />
      {definition.sections.map((section) => (
        <section
          key={section.key}
          aria-labelledby={`seccion-${section.key}`}
          className="flex flex-col gap-4"
        >
          <h2 id={`seccion-${section.key}`} className="text-base font-semibold">
            {section.title}
          </h2>
          {section.fields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              id={`campo-${field.key}`}
              value={values[field.key]}
              error={problems[field.key]}
              onChange={(value) => {
                onChange({ ...values, [field.key]: value });
              }}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

function plain(field: FormField, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (field.type === 'date' && typeof value === 'string') return formatDate(value);
  return typeof value === 'string' ? value : '—';
}

const CHECK_HEADERS = ['Punto', 'Resultado', 'Observación'];

function ChecklistView({
  field,
  value,
}: {
  readonly field: FormField;
  readonly value: unknown;
}): JSX.Element {
  const rows = checklistOf(field, value).map((answer, index) => [
    field.items[index] ?? '',
    answer.result === null ? '—' : CHECK_RESULTS[answer.result],
    answer.note === '' ? '—' : answer.note,
  ]);
  return (
    <RecordTable
      label={field.label}
      headers={CHECK_HEADERS}
      items={rows}
      keyOf={([item]) => item ?? ''}
      cellsOf={(row) => row}
      rowOf={(row) => ({ ...plainRow(CHECK_HEADERS, row), detail: row[1] })}
    />
  );
}

function TableView({
  field,
  value,
}: {
  readonly field: FormField;
  readonly value: unknown;
}): JSX.Element {
  const rows = tableOf(value);
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Sin filas.</p>;
  const headers = field.columns.map((column) => column.label);
  const cells = (row: (typeof rows)[number]): readonly string[] =>
    field.columns.map(({ key, type }) => {
      const text = row[key] ?? '';
      return (type === 'date' && text !== '' ? formatDate(text) : text) || '—';
    });
  return (
    <RecordTable
      label={field.label}
      headers={headers}
      items={rows}
      keyOf={(row) => `${field.key}-${String(rows.indexOf(row))}`}
      cellsOf={cells}
      rowOf={(row) => plainRow(headers, cells(row))}
    />
  );
}

/** El formato ya diligenciado, para leerlo. */
export function FormReadout({
  definition,
  values,
}: {
  readonly definition: FormDefinition;
  readonly values: FormValues;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      {definition.sections.map((section) => (
        <HrBlock key={section.key} id={`seccion-${section.key}`} title={section.title} card>
          <dl className="flex flex-col gap-4">
            {section.fields.map((field) => (
              <div key={field.key} className="flex flex-col gap-1">
                <dt className="text-sm text-muted-foreground">{field.label}</dt>
                <dd className="text-sm font-medium">
                  {field.type === 'checklist' ? (
                    <ChecklistView field={field} value={values[field.key]} />
                  ) : field.type === 'table' ? (
                    <TableView field={field} value={values[field.key]} />
                  ) : (
                    <span className="whitespace-pre-line">{plain(field, values[field.key])}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </HrBlock>
      ))}
    </div>
  );
}
