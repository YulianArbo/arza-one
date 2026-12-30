'use client';

import { Button, FormField } from '@arza/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type JSX, type ReactNode } from 'react';

import { FormError } from '../access/form-alert';
import {
  describeEmployee,
  NOT_FOUND,
  useEmployeeSearch,
  type FoundEmployee,
} from './employee-search';

// Buscador de fichas (B52): está en la portada de Talento y SST y en «Ficha del colaborador».

export const EMPLOYEE_PATH = '/app/talento-y-sst/colaboradores';

function Matches({ results }: { readonly results: readonly FoundEmployee[] }): JSX.Element {
  if (results.length === 0) return <p role="status">{NOT_FOUND}</p>;
  return (
    <ul
      className="divide-y overflow-hidden rounded-xl border bg-card"
      aria-label="Resultados de la búsqueda"
    >
      {results.map((employee) => (
        <li key={employee.id} className="flex flex-col gap-0.5 px-4 py-3">
          <Link className="font-semibold underline" href={`${EMPLOYEE_PATH}/${employee.id}`}>
            {employee.name}
          </Link>
          <span className="text-[0.8125rem] text-muted-foreground">
            {describeEmployee(employee)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SearchForm(props: {
  readonly problem: string | null;
  readonly action: ReturnType<typeof useEmployeeSearch>['action'];
  readonly onSearch: (query: string) => void;
}): JSX.Element {
  const { problem, action, onSearch } = props;
  const [query, setQuery] = useState('');
  return (
    <form
      role="search"
      noValidate
      className="flex min-w-0 flex-1 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(query);
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <FormField
            id="buscar-colaborador"
            label="Documento, o nombre y apellido"
            value={query}
            error={problem}
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </div>
        <Button type="submit" className="self-start sm:mt-5" disabled={action.pending}>
          {action.pending ? 'Buscando…' : 'Buscar'}
        </Button>
      </div>
      {action.error === null ? null : <FormError error={action.error} />}
    </form>
  );
}

/** Con una sola coincidencia abre la ficha; con varias, las muestra para elegir. */
export function EmployeeSearchBox(props: {
  /** Acción al lado del buscador, como agregar un colaborador. */
  readonly action?: ReactNode;
  /** Lo que se ve antes de la primera búsqueda. */
  readonly children?: ReactNode;
}): JSX.Element {
  const router = useRouter();
  const { results, problem, action, search } = useEmployeeSearch({
    activeOnly: false,
    onFound: (found) => {
      const [only] = found;
      if (found.length === 1 && only !== undefined) router.push(`${EMPLOYEE_PATH}/${only.id}`);
    },
  });
  return (
    <>
      <div className="flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-start">
        <SearchForm problem={problem} action={action} onSearch={search} />
        {props.action === undefined ? null : <div className="sm:mt-5.5">{props.action}</div>}
      </div>
      {action.dialog}
      {results === null ? props.children : <Matches results={results} />}
    </>
  );
}
