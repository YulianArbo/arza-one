import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { searchList } from '../test-support/search';
import { SearchResults, useSearchFirst } from './search-first';

function Screen({ shortest }: { readonly shortest?: number }): JSX.Element {
  const [q, setQ] = useState('');
  const search = useSearchFirst<{ q: string; status: string }>(shortest);
  return (
    <>
      <label>
        Texto
        <input
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          search.search({ q, status: '' });
        }}
      >
        Buscar
      </button>
      <SearchResults search={search}>{(filters) => <p>Resultados de {filters.q}</p>}</SearchResults>
    </>
  );
}

describe('listados solo con consulta (B54)', () => {
  it('al abrir invita a buscar y no muestra resultados', () => {
    render(<Screen />);
    expect(screen.getByText('Busque para ver resultados')).toBeVisible();
    expect(screen.queryByText(/Resultados de/u)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('muestra los resultados de lo que se buscó, sin espacios de sobra', async () => {
    render(<Screen />);
    await searchList('Texto', '  andina ');
    expect(screen.getByText('Resultados de andina')).toBeVisible();
  });

  it('buscar sin datos pide uno y quita los resultados anteriores', async () => {
    render(<Screen />);
    await searchList('Texto', 'andina');
    await searchList('Texto', '   ');
    expect(screen.getByRole('alert')).toHaveTextContent('Falta qué buscar');
    expect(screen.queryByText(/Resultados de/u)).toBeNull();
  });

  it('si la búsqueda pide dos letras, con una lo explica', async () => {
    render(<Screen shortest={2} />);
    await searchList('Texto', 'a');
    expect(screen.getByRole('alert')).toHaveTextContent('Escriba al menos dos letras');
    await userEvent.type(screen.getByLabelText('Texto'), 'n');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByText('Resultados de an')).toBeVisible();
  });
});
