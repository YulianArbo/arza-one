'use client';

import { partyRoleSchema, partyStatusSchema, type PartySummary } from '@arza/contracts';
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
import { BookUser } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type SubmitEvent } from 'react';

import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { SearchResults, useSearchFirst } from '../../components/search-first';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import {
  identification,
  KIND_LABELS,
  NEW_PARTY_PATH,
  optionsFrom,
  partyPath,
  ROLE_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
} from './labels';
import { useParties, type PartyFilters } from './queries';

const NO_FILTERS: PartyFilters = { q: '', role: '', status: '' };
const ROLE_OPTIONS = [
  { value: '', label: 'Todos' },
  ...optionsFrom(partyRoleSchema.options, ROLE_LABELS),
];
const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  ...optionsFrom(partyStatusSchema.options, STATUS_LABELS),
];

function partyRow(party: PartySummary): HrRow {
  const roles = party.roles.map((role) => ROLE_LABELS[role]).join(', ') || 'Sin papel';
  return {
    title: party.name,
    detail: `${identification(party)} · ${roles}`,
    status: <Badge tone={STATUS_TONES[party.status]}>{STATUS_LABELS[party.status]}</Badge>,
    mark: party.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Tipo', value: KIND_LABELS[party.kind] },
            { label: 'Documento', value: identification(party) },
            { label: 'Papeles', value: roles },
            { label: 'Ciudad', value: party.city ?? '—' },
          ]}
        />
        <RowActions>
          <OpenRecord href={partyPath(party.id)} label="Abrir la ficha" />
        </RowActions>
      </>
    ),
  };
}

function PartyTable(props: { readonly parties: readonly PartySummary[] }): JSX.Element {
  if (props.parties.length === 0) {
    return (
      <EmptyState
        icon={<BookUser />}
        title="No hay terceros con esos filtros"
        description="Cambie la búsqueda, el papel o el estado."
      />
    );
  }
  return (
    <HrRows
      label="Terceros"
      items={props.parties}
      empty=""
      keyOf={(party) => party.id}
      rowOf={partyRow}
    />
  );
}

const SELECTS = [
  ['papel-tercero', 'Papel', 'role', ROLE_OPTIONS],
  ['estado-tercero', 'Estado', 'status', STATUS_OPTIONS],
] as const;

function Filters({ onApply }: { readonly onApply: (filters: PartyFilters) => void }): JSX.Element {
  const [values, setValues] = useState(NO_FILTERS);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply(values);
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_10rem_10rem_auto] sm:items-end"
    >
      <FormField
        id="buscar-tercero"
        label="Buscar por nombre, documento o correo"
        required={false}
        value={values.q}
        onChange={(event) => {
          setValues({ ...values, q: event.target.value });
        }}
      />
      {SELECTS.map(([id, label, key, options]) => (
        <SelectField
          key={id}
          id={id}
          label={label}
          required={false}
          options={options}
          value={values[key]}
          onChange={(event) => {
            setValues({ ...values, [key]: event.target.value });
          }}
        />
      ))}
      <Button type="submit" variant="outline">
        Buscar
      </Button>
    </form>
  );
}

function Results({ filters }: { readonly filters: PartyFilters }): JSX.Element {
  const trail = useCursorTrail();
  const page = useParties(filters, trail.cursor);
  return (
    <QueryState query={page} loadingLabel="Cargando los terceros">
      {(data) => (
        <>
          <PartyTable parties={data.data} />
          <Pager page={data} {...trail.pager} />
        </>
      )}
    </QueryState>
  );
}

/** Terceros de la empresa: aparecen al buscar, por páginas (numeral 16.4, patrón de listado). */
export function PartyList(): JSX.Element {
  const search = useSearchFirst<PartyFilters>();
  const canCreate = usePermissions().can('party.create');
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar
        action={
          canCreate ? (
            <Button asChild>
              <Link href={NEW_PARTY_PATH}>Registrar un tercero</Link>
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
