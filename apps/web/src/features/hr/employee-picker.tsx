'use client';

import { Button, FormField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { FormError } from '../access/form-alert';
import {
  describeEmployee,
  NOT_FOUND,
  useEmployeeSearch,
  type FoundEmployee,
} from './employee-search';

// Elegir a un colaborador en un formulario (B52). Reemplaza la lista desplegable de toda la planta:
// se busca a la persona y su identificador viaja en el formulario.

/** Lo que se necesita del campo; no se importa de hr-form para no cerrar un ciclo. */
interface PickerField {
  readonly key: string;
  readonly label: string;
  readonly required?: boolean;
}

function Results(props: {
  readonly results: readonly FoundEmployee[] | null;
  readonly onChoose: (employee: FoundEmployee) => void;
}): JSX.Element | null {
  if (props.results === null) return null;
  if (props.results.length === 0) return <p role="status">{NOT_FOUND}</p>;
  return (
    <ul className="divide-y rounded-md border" aria-label="Resultados">
      {props.results.map((employee) => (
        <li key={employee.id}>
          <button
            type="button"
            className="flex min-h-11 w-full flex-col px-3 py-2 text-left hover:bg-muted"
            onClick={() => {
              props.onChoose(employee);
            }}
          >
            <span className="font-medium">{employee.name}</span>
            <span className="text-sm text-muted-foreground">{describeEmployee(employee)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Chosen(props: {
  readonly field: PickerField;
  readonly employee: FoundEmployee;
  readonly onClear: () => void;
}): JSX.Element {
  const { field, employee, onClear } = props;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{field.label}</span>
      <input type="hidden" name={field.key} value={employee.id} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
        <span>
          <strong>{employee.name}</strong> · {describeEmployee(employee)}
        </span>
        <Button type="button" size="sm" variant="outline" onClick={onClear}>
          Cambiar colaborador
        </Button>
      </div>
    </div>
  );
}

function PickerSearch(props: {
  readonly field: PickerField;
  readonly problem: string | null;
  readonly pending: boolean;
  readonly onSearch: (query: string) => void;
}): JSX.Element {
  const { field, onSearch } = props;
  const [query, setQuery] = useState('');
  return (
    <>
      <FormField
        id={`hr-${field.key}`}
        label={field.label}
        required={field.required}
        hint="Documento completo, o nombre y apellido. Luego pulse «Buscar»."
        value={query}
        error={props.problem}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          onSearch(query);
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={props.pending}
        onClick={() => {
          onSearch(query);
        }}
      >
        {props.pending ? 'Buscando…' : 'Buscar'}
      </Button>
    </>
  );
}

export function EmployeePicker(props: {
  readonly field: PickerField;
  readonly error: string | null;
}): JSX.Element {
  const { field, error } = props;
  const [chosen, setChosen] = useState<FoundEmployee | null>(null);
  const { results, problem, action, search } = useEmployeeSearch({
    activeOnly: true,
    onFound: (found) => {
      if (found.length === 1) setChosen(found[0] ?? null);
    },
  });
  const clear = () => {
    setChosen(null);
  };
  if (chosen !== null) return <Chosen field={field} employee={chosen} onClear={clear} />;
  const missing = error === null ? null : 'Busque y elija al colaborador.';
  return (
    <div className="flex flex-col gap-2">
      <PickerSearch
        field={field}
        problem={problem ?? missing}
        pending={action.pending}
        onSearch={search}
      />
      {action.error === null ? null : <FormError error={action.error} />}
      {action.dialog}
      <Results results={results} onChoose={setChosen} />
    </div>
  );
}
