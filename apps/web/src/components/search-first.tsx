import { EmptyState } from '@arza/ui';
import { Search } from 'lucide-react';
import { Fragment, useState, type JSX, type ReactNode } from 'react';

// Listados solo con consulta (B54, etapa 1): la pantalla abre con el buscador y sus filtros, y no
// pide ni muestra registros hasta que la persona busca algo.

type SearchProblem = 'empty' | 'short';

interface SearchState<T> {
  /** Lo que se buscó; null mientras no haya una consulta válida. */
  readonly filters: T | null;
  readonly problem: SearchProblem | null;
}

export interface SearchFirst<T> extends SearchState<T> {
  readonly search: (values: T) => void;
}

interface Searchable {
  readonly q?: string | undefined;
}

function trimmed<T extends object>(values: T): T {
  const entries = Object.entries(values).map(([key, value]: [string, unknown]) => [
    key,
    typeof value === 'string' ? value.trim() : value,
  ]);
  return Object.fromEntries(entries) as T;
}

function problemOf(filters: Searchable, shortest: number): SearchProblem | null {
  if (Object.values(filters).every((value) => value === '' || value === undefined)) return 'empty';
  const length = filters.q?.length ?? 0;
  return length > 0 && length < shortest ? 'short' : null;
}

/** `shortest`: las letras que la API pide, como mínimo, para buscar por texto. */
export function useSearchFirst<T extends Searchable>(shortest = 1): SearchFirst<T> {
  const [state, setState] = useState<SearchState<T>>({ filters: null, problem: null });
  return {
    ...state,
    search: (values) => {
      const filters = trimmed(values);
      const problem = problemOf(filters, shortest);
      setState({ filters: problem === null ? filters : null, problem });
    },
  };
}

const PROMPTS = {
  start: {
    title: 'Busque para ver resultados',
    description: 'Escriba un dato o elija un filtro y pulse «Buscar».',
  },
  empty: {
    title: 'Falta qué buscar',
    description: 'Escriba un dato o elija un filtro, y pulse «Buscar» otra vez.',
  },
  short: {
    title: 'El texto es muy corto',
    description: 'Escriba al menos dos letras o números para buscar.',
  },
} as const;

/** Los resultados de la consulta, desde la primera página; antes de ella, la invitación a buscar. */
export function SearchResults<T>(props: {
  readonly search: SearchFirst<T>;
  readonly children: (filters: T) => ReactNode;
}): JSX.Element {
  const { filters, problem } = props.search;
  if (filters === null) {
    return (
      <div role={problem === null ? undefined : 'alert'}>
        <EmptyState icon={<Search />} {...PROMPTS[problem ?? 'start']} />
      </div>
    );
  }
  return <Fragment key={JSON.stringify(filters)}>{props.children(filters)}</Fragment>;
}
