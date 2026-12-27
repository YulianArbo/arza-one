'use client';

import { Button, ForbiddenState, FormField } from '@arza/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { FormError } from '../access/form-alert';
import { usePermissions } from '../session/permissions';
import {
  describeEmployee,
  NOT_FOUND,
  useEmployeeSearch,
  type FoundEmployee,
} from './employee-search';

// «Ficha del colaborador» (B52): empieza vacía. Se busca a la persona y se abre su ficha.

export const EMPLOYEE_PATH = '/app/talento-y-sst/colaboradores';

const NOTES = [
  {
    title: 'No hay lista abierta',
    text: 'Los datos de cada persona se abren uno a uno, cuando se necesitan para el trabajo.',
  },
  {
    title: 'Cada quien ve lo que le corresponde',
    text: 'Las pestañas dependen de sus permisos y cada consulta queda registrada.',
  },
  {
    title: 'Cómo buscar',
    text: 'Escriba el documento completo, o el nombre y al menos un apellido. Las tildes no importan.',
  },
] as const;

function Notes(): JSX.Element {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {NOTES.map(({ title, text }) => (
        <li key={title} className="rounded-md border p-4">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-muted-foreground">{text}</p>
        </li>
      ))}
    </ul>
  );
}

function Matches({ results }: { readonly results: readonly FoundEmployee[] }): JSX.Element {
  if (results.length === 0) return <p role="status">{NOT_FOUND}</p>;
  return (
    <ul className="divide-y rounded-md border" aria-label="Resultados de la búsqueda">
      {results.map((employee) => (
        <li key={employee.id} className="flex flex-col gap-1 p-3">
          <Link className="font-semibold underline" href={`${EMPLOYEE_PATH}/${employee.id}`}>
            {employee.name}
          </Link>
          <span className="text-sm text-muted-foreground">{describeEmployee(employee)}</span>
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
      className="flex max-w-2xl flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(query);
      }}
    >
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
      <Button type="submit" className="self-start" disabled={action.pending}>
        {action.pending ? 'Buscando…' : 'Buscar'}
      </Button>
      {action.error === null ? null : <FormError error={action.error} />}
    </form>
  );
}

export function EmployeeFinder(): JSX.Element {
  const { canAll } = usePermissions();
  const router = useRouter();
  const { results, problem, action, search } = useEmployeeSearch({
    activeOnly: false,
    onFound: (found) => {
      const [only] = found;
      if (found.length === 1 && only !== undefined) router.push(`${EMPLOYEE_PATH}/${only.id}`);
    },
  });
  if (!canAll('hr.employee.read')) return <ForbiddenState />;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ficha del colaborador"
        description="Busque a la persona para abrir su ficha."
      />
      <SearchForm problem={problem} action={action} onSearch={search} />
      {action.dialog}
      {results === null ? <Notes /> : <Matches results={results} />}
    </div>
  );
}
