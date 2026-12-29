'use client';

import { quoteStatusSchema, type QuoteSummary } from '@arza/contracts';
import {
  Badge,
  Button,
  EmptyState,
  FactList,
  FormField,
  Pager,
  SelectField,
  useCursorTrail,
} from '@arza/ui';
import { FileText } from 'lucide-react';
import { useState, type JSX, type SubmitEvent } from 'react';

import { OpenRecord } from '../../components/record-parts';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { CRM_PATHS, formatPesos, optionsOf, QUOTE_STATUS_TONES, QUOTE_STATUSES } from './labels';
import { useQuotes } from './queries';

// Cotizaciones (B23, numeral 16.4, patrón de listado): las más recientes primero, una fila por
// cotización con su última versión. Se crean desde la ficha de la oportunidad.

const STATUS_OPTIONS = optionsOf(quoteStatusSchema.options, QUOTE_STATUSES, 'Todos');

interface QuoteFilters {
  readonly q: string;
  readonly status: string;
}

const NO_FILTERS: QuoteFilters = { q: '', status: '' };

function quoteRow(quote: QuoteSummary, showOpportunity: boolean): HrRow {
  return {
    title: `${quote.code} · v${String(quote.version_number)}`,
    detail: showOpportunity ? `${quote.party.name} · ${quote.opportunity.title}` : quote.party.name,
    status: <Badge tone={QUOTE_STATUS_TONES[quote.status]}>{QUOTE_STATUSES[quote.status]}</Badge>,
    mark: quote.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Cliente', value: quote.party.name },
            { label: 'Total', value: formatPesos(quote.total) },
            { label: 'Válida hasta', value: formatDate(quote.valid_until) },
          ]}
        />
        <RowActions>
          <OpenRecord href={CRM_PATHS.quote(quote.id)} label="Abrir la cotización" />
        </RowActions>
      </>
    ),
  };
}

/** Lista de cotizaciones, también para la ficha de la oportunidad. */
export function QuoteTable(props: {
  readonly quotes: readonly QuoteSummary[];
  readonly showOpportunity: boolean;
  readonly empty: string;
}): JSX.Element {
  return (
    <HrRows
      label="Cotizaciones"
      items={props.quotes}
      empty={props.empty}
      keyOf={(quote) => quote.id}
      rowOf={(quote) => quoteRow(quote, props.showOpportunity)}
    />
  );
}

function Filters({ onApply }: { readonly onApply: (filters: QuoteFilters) => void }): JSX.Element {
  const [values, setValues] = useState(NO_FILTERS);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply(values);
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
    >
      <FormField
        id="buscar-cotizacion"
        label="Buscar por código o cliente"
        required={false}
        value={values.q}
        onChange={(event) => {
          setValues({ ...values, q: event.target.value });
        }}
      />
      <SelectField
        id="estado-cotizacion"
        label="Estado"
        required={false}
        options={STATUS_OPTIONS}
        value={values.status}
        onChange={(event) => {
          setValues({ ...values, status: event.target.value });
        }}
      />
      <Button type="submit" variant="outline">
        Buscar
      </Button>
    </form>
  );
}

export function QuoteList(): JSX.Element {
  const [filters, setFilters] = useState(NO_FILTERS);
  const trail = useCursorTrail();
  const page = useQuotes({ ...filters, cursor: trail.cursor, limit: '25' });
  const filtered = filters.q !== '' || filters.status !== '';
  return (
    <div className="flex flex-col gap-4">
      <Filters
        onApply={(next) => {
          setFilters(next);
          trail.reset();
        }}
      />
      <QueryState query={page} loadingLabel="Cargando las cotizaciones">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              icon={<FileText />}
              title={
                filtered ? 'No hay cotizaciones con esos filtros' : 'Todavía no hay cotizaciones'
              }
              description={
                filtered
                  ? 'Cambie la búsqueda o el estado.'
                  : 'Las cotizaciones se crean desde la ficha de una oportunidad abierta del embudo.'
              }
            />
          ) : (
            <>
              <QuoteTable quotes={data.data} showOpportunity empty="" />
              <Pager page={data} {...trail.pager} />
            </>
          )
        }
      </QueryState>
    </div>
  );
}
