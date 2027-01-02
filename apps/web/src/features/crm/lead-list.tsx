'use client';

import { leadStatusSchema, type LeadSummary } from '@arza/contracts';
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
import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { SearchResults, useSearchFirst } from '../../components/search-first';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { bogotaToday, CRM_PATHS, LEAD_STATUS_TONES, LEAD_STATUSES, optionsOf } from './labels';
import { useLeads } from './queries';

// Prospectos (B22, ficha 17.6; numeral 16.4, patrón de listado): los más recientes primero, con
// búsqueda por código, nombre o empresa y filtro por estado.

const STATUS_OPTIONS = optionsOf(leadStatusSchema.options, LEAD_STATUSES, 'Todos');

interface LeadFilters {
  readonly q: string;
  readonly status: string;
}

const NO_FILTERS: LeadFilters = { q: '', status: '' };

function LeadBadge({ lead }: { readonly lead: LeadSummary }): JSX.Element {
  return <Badge tone={LEAD_STATUS_TONES[lead.status]}>{LEAD_STATUSES[lead.status]}</Badge>;
}

function leadFacts(lead: LeadSummary) {
  return {
    contact: lead.email ?? lead.phone ?? '—',
    source: lead.other_detail ?? lead.source.label,
    owner: lead.owner?.name ?? '—',
    date: formatDate(bogotaToday(new Date(lead.created_at))),
  };
}

function leadCells(lead: LeadSummary): readonly ReactNode[] {
  const { contact, source, owner, date } = leadFacts(lead);
  return [
    <div key="prospecto">
      <Link
        href={CRM_PATHS.lead(lead.id)}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        {lead.person.name}
      </Link>
      <p className="text-xs text-muted-foreground">
        {lead.code}
        {lead.company_name === null ? '' : ` · ${lead.company_name}`}
      </p>
    </div>,
    contact,
    source,
    owner,
    date,
    <LeadBadge key="estado" lead={lead} />,
  ];
}

/** El mismo prospecto en el celular. */
function leadRow(lead: LeadSummary): HrRow {
  const { contact, source, owner, date } = leadFacts(lead);
  return {
    code: lead.code,
    title: lead.person.name,
    detail: lead.company_name,
    status: <LeadBadge lead={lead} />,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Contacto', value: contact },
            { label: 'Origen', value: source },
            { label: 'Responsable', value: owner },
            { label: 'Fecha', value: date },
          ]}
        />
        <RowActions>
          <OpenRecord href={CRM_PATHS.lead(lead.id)} label="Abrir la ficha" />
        </RowActions>
      </>
    ),
  };
}

function Filters({ onApply }: { readonly onApply: (filters: LeadFilters) => void }): JSX.Element {
  const [values, setValues] = useState(NO_FILTERS);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply(values);
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end"
    >
      <FormField
        id="buscar-prospecto"
        label="Buscar por código, nombre o empresa"
        required={false}
        value={values.q}
        onChange={(event) => {
          setValues({ ...values, q: event.target.value });
        }}
      />
      <SelectField
        id="estado-prospecto"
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

function LeadTable(props: { readonly leads: readonly LeadSummary[] }): JSX.Element {
  if (props.leads.length === 0) {
    return (
      <EmptyState
        icon={<UserPlus />}
        title="No hay prospectos con esos filtros"
        description="Cambie la búsqueda o el estado."
      />
    );
  }
  return (
    <RecordTable
      label="Prospectos"
      headers={['Prospecto', 'Contacto', 'Origen', 'Responsable', 'Fecha', 'Estado']}
      items={props.leads}
      keyOf={(lead) => lead.id}
      cellsOf={leadCells}
      rowOf={leadRow}
    />
  );
}

function Results({ filters }: { readonly filters: LeadFilters }): JSX.Element {
  const trail = useCursorTrail();
  const page = useLeads({ ...filters, cursor: trail.cursor, limit: '25' });
  return (
    <QueryState query={page} loadingLabel="Cargando los prospectos">
      {(data) => (
        <>
          <LeadTable leads={data.data} />
          <Pager page={data} {...trail.pager} />
        </>
      )}
    </QueryState>
  );
}

export function LeadList(): JSX.Element {
  const search = useSearchFirst<LeadFilters>();
  const canCreate = usePermissions().can('crm.lead.create');
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar
        action={
          canCreate ? (
            <Button asChild>
              <Link href={CRM_PATHS.newLead}>Registrar prospecto</Link>
            </Button>
          ) : null
        }
      >
        <Filters onApply={search.search} />
      </ListToolbar>
      <SearchResults search={search}>{(filters) => <Results filters={filters} />}</SearchResults>
    </div>
  );
}
