'use client';

import {
  documentStatusSchema,
  type DocumentStatus,
  type MasterListEntry,
  type MasterListQuery,
} from '@arza/contracts';
import { Badge, Button, EmptyState, FactList, SelectField } from '@arza/ui';
import { ListChecks } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { SearchResults, useSearchFirst } from '../../components/search-first';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { useCatalog, useOrgUnits } from '../organization/queries';
import { TextInput } from '../organization/record-dialog';
import { ReportExport } from '../reports/report-export';
import { DOCUMENT_STATUS_LABELS, DOCUMENT_STATUS_TONES, documentPath } from './labels';
import { masterListFilters, useMasterList } from './sgc-queries';

// Listado Maestro en línea y exportable (B19, RE-SGC-001 y ficha 17.4): código, nombre, tipo,
// proceso, versión, fecha, estado y responsable de cada documento del SGC, siempre al día.

type Filters = Partial<Pick<MasterListQuery, 'process_id' | 'doc_type' | 'q'>> & {
  readonly status: DocumentStatus;
};

const STATUS_OPTIONS = Object.entries(DOCUMENT_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

interface FilterProps {
  readonly filters: Filters;
  readonly onChange: (filters: Filters) => void;
}

/** Proceso y tipo de documento. */
function OrgFilters({ filters, onChange }: FilterProps): JSX.Element {
  const processes = (useOrgUnits().data?.data ?? []).filter((unit) => unit.kind === 'process');
  const types = useCatalog('document_types').data?.items ?? [];
  return (
    <>
      <SelectField
        id="listado-proceso"
        label="Proceso"
        required={false}
        value={filters.process_id ?? ''}
        options={[
          { value: '', label: 'Todos' },
          ...processes.map((unit) => ({ value: unit.id, label: `${unit.code} · ${unit.name}` })),
        ]}
        onChange={(event) => {
          onChange({ ...filters, process_id: event.target.value });
        }}
      />
      <SelectField
        id="listado-tipo"
        label="Tipo"
        required={false}
        value={filters.doc_type ?? ''}
        options={[
          { value: '', label: 'Todos' },
          ...types.map((item) => ({ value: item.code, label: `${item.code} · ${item.label}` })),
        ]}
        onChange={(event) => {
          onChange({ ...filters, doc_type: event.target.value });
        }}
      />
    </>
  );
}

function SearchForm(props: FilterProps & { readonly onSearch: () => void }): JSX.Element {
  const { filters, onChange } = props;
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    props.onSearch();
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-2 sm:items-end xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
    >
      <SelectField
        id="listado-estado"
        label="Estado"
        required={false}
        value={filters.status}
        options={STATUS_OPTIONS}
        onChange={(event) => {
          const status = documentStatusSchema.safeParse(event.target.value);
          if (status.success) onChange({ ...filters, status: status.data });
        }}
      />
      <OrgFilters filters={filters} onChange={onChange} />
      <TextInput
        id="listado-buscar"
        label="Buscar por código o nombre"
        value={filters.q ?? ''}
        onValue={(q) => {
          onChange({ ...filters, q });
        }}
      />
      <Button type="submit" variant="outline" className="justify-self-start">
        Buscar
      </Button>
    </form>
  );
}

function EntryStatus({ entry }: { readonly entry: MasterListEntry }): JSX.Element {
  return (
    <Badge tone={DOCUMENT_STATUS_TONES[entry.status]}>{DOCUMENT_STATUS_LABELS[entry.status]}</Badge>
  );
}

function entryCells(entry: MasterListEntry): readonly ReactNode[] {
  return [
    <Link
      key="codigo"
      href={documentPath(entry.document_id)}
      className="font-medium whitespace-nowrap text-primary hover:underline"
    >
      {entry.code}
    </Link>,
    entry.title,
    entry.doc_type_label,
    entry.process?.code ?? '—',
    entry.version_label ?? '—',
    formatDate(entry.effective_date),
    <EntryStatus key="estado" entry={entry} />,
    entry.owner_position ?? '—',
  ];
}

function entryRow(entry: MasterListEntry): HrRow {
  return {
    code: entry.code,
    title: entry.title,
    detail: entry.doc_type_label,
    status: <EntryStatus entry={entry} />,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Proceso', value: entry.process?.code ?? '—' },
            { label: 'Versión', value: entry.version_label ?? '—' },
            { label: 'Fecha', value: formatDate(entry.effective_date) },
            { label: 'Responsable', value: entry.owner_position ?? '—' },
          ]}
        />
        <RowActions>
          <OpenRecord href={documentPath(entry.document_id)} label="Abrir el documento" />
        </RowActions>
      </>
    ),
  };
}

function Entries({ entries }: { readonly entries: readonly MasterListEntry[] }): JSX.Element {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<ListChecks />}
        title="No hay documentos con estos filtros"
        description="Cambie los filtros o cargue el Listado Maestro con el comando de carga inicial."
      />
    );
  }
  return (
    <RecordTable
      label="Listado Maestro"
      headers={['Código', 'Nombre', 'Tipo', 'Proceso', 'Versión', 'Fecha', 'Estado', 'Responsable']}
      items={entries}
      keyOf={(entry) => entry.document_id}
      cellsOf={entryCells}
      rowOf={entryRow}
    />
  );
}

function Results({ filters }: { readonly filters: Filters }): JSX.Element {
  const list = useMasterList(filters);
  return (
    <QueryState query={list} loadingLabel="Cargando el Listado Maestro">
      {(data) => (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{String(data.total)} documentos.</p>
          <Entries entries={data.data} />
        </div>
      )}
    </QueryState>
  );
}

export function MasterList(): JSX.Element {
  const [filters, setFilters] = useState<Filters>({ status: 'current' });
  const search = useSearchFirst<Filters>(2);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Listado Maestro"
        description="Los documentos del SGC (RE-SGC-001), siempre al día: se arma con los documentos mismos."
      />
      <ListToolbar
        action={<ReportExport report="master_list" screenFilters={masterListFilters(filters)} />}
      >
        <SearchForm
          filters={filters}
          onChange={setFilters}
          onSearch={() => {
            search.search(filters);
          }}
        />
      </ListToolbar>
      <SearchResults search={search}>{(found) => <Results filters={found} />}</SearchResults>
    </div>
  );
}
