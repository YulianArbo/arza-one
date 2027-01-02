'use client';

import { Button, FormField, Pager, SelectField, useCursorTrail } from '@arza/ui';
import { useState, type JSX, type SubmitEvent } from 'react';

import { SearchResults, useSearchFirst } from '../../components/search-first';
import { ActionIcon } from '../../lib/ui/action-icon';
import { startOfBogotaDay } from '../administration/labels';
import { QueryState } from '../administration/query-state';
import { ReportExport } from '../reports/report-export';
import { AuditEventTable } from './audit-event-table';
import { RESULT_LABELS } from './labels';
import { AUDIT_KEYS, useAuditEvents, type AuditFilters } from './queries';

const DAY_MS = 24 * 60 * 60 * 1000;

const RESULT_OPTIONS = [
  { value: '', label: 'Todos' },
  ...Object.entries(RESULT_LABELS).map(([value, label]) => ({ value, label })),
];

const ACTION_HINT_ID = 'auditoria-accion-ayuda';

interface FormValues {
  readonly since: string;
  readonly until: string;
  readonly action: string;
  readonly result: string;
}

const EMPTY: FormValues = { since: '', until: '', action: '', result: '' };

/** Del formulario a los filtros de la API: «hasta» incluye todo ese día en hora de Colombia. */
function filtersOf(values: FormValues): AuditFilters {
  const until = values.until === '' ? '' : startOfBogotaDay(values.until);
  return {
    from: values.since === '' ? '' : startOfBogotaDay(values.since),
    to: until === '' ? '' : new Date(new Date(until).getTime() + DAY_MS).toISOString(),
    action: values.action.trim().toLowerCase(),
    result: values.result,
  };
}

/** Solo los filtros con valor: la exportación no acepta campos vacíos. */
function usedFilters(filters: AuditFilters): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

interface FieldProps {
  readonly value: string;
  readonly onChange: (event: { target: { value: string } }) => void;
}

function FilterFields({
  field,
}: {
  readonly field: (name: keyof FormValues) => FieldProps;
}): JSX.Element {
  return (
    <>
      <FormField
        id="auditoria-desde"
        label="Desde"
        required={false}
        type="date"
        {...field('since')}
      />
      <FormField
        id="auditoria-hasta"
        label="Hasta"
        required={false}
        type="date"
        {...field('until')}
      />
      <FormField
        id="auditoria-accion"
        label="Acción"
        required={false}
        aria-describedby={ACTION_HINT_ID}
        {...field('action')}
      />
      <SelectField
        id="auditoria-resultado"
        label="Resultado"
        required={false}
        options={RESULT_OPTIONS}
        {...field('result')}
      />
    </>
  );
}

function Filters({ onApply }: { readonly onApply: (filters: AuditFilters) => void }): JSX.Element {
  const [values, setValues] = useState<FormValues>(EMPTY);
  const field = (name: keyof FormValues): FieldProps => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [name]: event.target.value });
    },
  });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply(filtersOf(values));
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-[10rem_10rem_1fr_10rem_auto]"
    >
      <FilterFields field={field} />
      <Button type="submit" variant="outline" action="Buscar">
        <ActionIcon label="Buscar" />
        Buscar
      </Button>
    </form>
  );
}

function Results({ filters }: { readonly filters: AuditFilters }): JSX.Element {
  const trail = useCursorTrail();
  const page = useAuditEvents(filters, trail.cursor);
  return (
    <QueryState query={page} loadingLabel="Cargando la auditoría">
      {(data) => (
        <>
          <AuditEventTable
            events={data.data}
            caption="Eventos de la auditoría, lo más reciente primero"
            emptyTitle="No hay eventos con esos filtros"
            emptyDescription="Cambie las fechas, la acción o el resultado para ver otros eventos."
          />
          <Pager page={data} {...trail.pager} />
        </>
      )}
    </QueryState>
  );
}

/** Eventos de la auditoría: aparecen al buscar, por páginas (audit.event.read). */
export function AuditEvents(): JSX.Element {
  const search = useSearchFirst<AuditFilters>();
  return (
    <div className="flex flex-col gap-4">
      <Filters onApply={search.search} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p id={ACTION_HINT_ID} className="text-xs text-muted-foreground">
          En «Acción» escriba el código completo o su comienzo, por ejemplo iam.role o
          iam.user.lock.
        </p>
        <ReportExport
          report="audit"
          screenFilters={usedFilters(search.filters ?? {})}
          invalidate={[AUDIT_KEYS.exports]}
        />
      </div>
      <SearchResults search={search}>{(filters) => <Results filters={filters} />}</SearchResults>
    </div>
  );
}
