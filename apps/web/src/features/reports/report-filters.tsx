import {
  reportPeriodSchema,
  reportRangeSchema,
  reportYearSchema,
  type ReportFilter,
} from '@arza/contracts';
import { FormField } from '@arza/ui';
import type { JSX } from 'react';

import { bogotaToday } from '../crm/labels';

// Filtros de la ventana de exportación: un rango de fechas, un mes o un año, según el reporte.

export interface FilterValues {
  readonly from: string;
  readonly to: string;
  readonly period: string;
  readonly year: string;
}

export function initialFilters(): FilterValues {
  const today = bogotaToday();
  return { from: '', to: '', period: today.slice(0, 7), year: today.slice(0, 4) };
}

export type FilterResult =
  | { readonly body: Record<string, unknown> }
  | { readonly problems: Readonly<Record<string, string>> };

function parsed(filter: ReportFilter, values: FilterValues) {
  if (filter === 'range') {
    return reportRangeSchema.safeParse({
      from: values.from === '' ? undefined : values.from,
      to: values.to === '' ? undefined : values.to,
    });
  }
  if (filter === 'period') return reportPeriodSchema.safeParse({ period: values.period });
  return reportYearSchema.safeParse({ year: Number(values.year) });
}

/** Lo que se envía a la API, o el problema de cada campo. */
export function filterBody(filter: ReportFilter, values: FilterValues): FilterResult {
  if (filter === 'none' || filter === 'screen') return { body: {} };
  const result = parsed(filter, values);
  if (result.success) return { body: result.data };
  const problems: Record<string, string> = {};
  for (const issue of result.error.issues) problems[String(issue.path[0])] ??= issue.message;
  return { problems };
}

const FIELDS = {
  range: [
    { name: 'from', label: 'Desde', type: 'date', required: false },
    { name: 'to', label: 'Hasta', type: 'date', required: false },
  ],
  period: [{ name: 'period', label: 'Mes', type: 'month', required: true }],
  year: [{ name: 'year', label: 'Año', type: 'number', required: true }],
} as const;

const NOTES = {
  range: 'Deje las fechas en blanco para exportar todo.',
  none: 'El reporte lleva la información completa a la fecha.',
  screen: 'El reporte usa los mismos filtros que tiene puestos en la pantalla.',
} as const;

export function ReportFilterFields(props: {
  readonly idPrefix: string;
  readonly filter: ReportFilter;
  readonly values: FilterValues;
  readonly problems: Readonly<Record<string, string>>;
  readonly onChange: (values: FilterValues) => void;
}): JSX.Element {
  const { filter, values } = props;
  const fields = filter === 'none' || filter === 'screen' ? [] : FIELDS[filter];
  return (
    <div className="flex flex-col gap-3">
      {fields.length === 0 ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <FormField
              key={field.name}
              id={`${props.idPrefix}-${field.name}`}
              label={field.label}
              type={field.type}
              required={field.required}
              value={values[field.name]}
              error={props.problems[field.name] ?? null}
              onChange={(event) => {
                props.onChange({ ...values, [field.name]: event.target.value });
              }}
            />
          ))}
        </div>
      )}
      {filter === 'period' || filter === 'year' ? null : (
        <p className="text-sm text-muted-foreground">{NOTES[filter]}</p>
      )}
    </div>
  );
}
