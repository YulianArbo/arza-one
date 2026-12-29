import { screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { renderWithApi } from '../test-support/fake-api';
import { openRow } from '../test-support/hr-fixtures';
import { RecordTable } from './record-table';

// Una tabla que compara (D3): tabla en computador y filas en celular, con los mismos datos.

afterEach(() => {
  vi.unstubAllGlobals();
});

const ITEMS = [
  { id: 'a', name: 'Revisar la oferta', person: 'Ana Prueba', due: '30/12/2026' },
  { id: 'b', name: 'Pagar la póliza', person: 'Luis Prueba', due: '31/12/2026' },
];

function show(narrow: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: narrow, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  renderWithApi(
    <RecordTable
      label="Tareas"
      headers={['Tarea', 'Responsable', 'Vence']}
      items={ITEMS}
      keyOf={(item) => item.id}
      cellsOf={(item) => [item.name, item.person, item.due]}
      rowOf={(item) => ({ title: item.name, detail: item.person, content: <p>{item.due}</p> })}
    />,
  );
}

it('en computador es una tabla con una celda por encabezado', () => {
  show(false);
  expect(screen.getAllByRole('columnheader')).toHaveLength(3);
  const row = screen.getByRole('row', { name: /Revisar la oferta/u });
  expect(
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['Revisar la oferta', 'Ana Prueba', '30/12/2026']);
});

it('en celular son filas que se abren, sin tabla', async () => {
  show(true);
  expect(screen.queryByRole('table')).toBeNull();
  await openRow('Pagar la póliza');
  expect(screen.getByText('31/12/2026')).toBeInTheDocument();
});
