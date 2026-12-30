'use client';

import { FactList, SimpleTable, TableCell, TableRow } from '@arza/ui';
import { useSyncExternalStore, type JSX, type ReactNode } from 'react';

import { HrRows, type HrRow } from '../features/hr/hr-block';

// Tablas que comparan (D3, 29/12/2026): en computador siguen siendo tablas; en celular, las mismas
// filas que se abren del resto de la plataforma. Se pinta una sola de las dos.

/** Mismo ancho en que el menú lateral pasa a un botón. Al imprimir siempre sale la tabla completa. */
const NARROW = 'screen and (max-width: 47.9375rem)';

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
  };
}

function isNarrow(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(NARROW).matches;
}

/** Fila de una tabla corta sin acciones: la primera celda la titula y las demás son sus datos. */
export function plainRow(headers: readonly string[], cells: readonly ReactNode[]): HrRow {
  const facts = headers.slice(1).map((label, index) => ({ label, value: cells[index + 1] }));
  return { title: cells[0], content: <FactList facts={facts} /> };
}

interface RecordTableProps<T> {
  /** Qué lista es, para el lector de pantalla. */
  readonly label: string;
  /** Encabezados de las columnas; uno vacío se anuncia como «Acciones». */
  readonly headers: readonly string[];
  readonly items: readonly T[];
  readonly keyOf: (item: T) => string;
  /** Una celda por encabezado, en su orden. */
  readonly cellsOf: (item: T) => readonly ReactNode[];
  /** Los mismos datos y acciones, como fila que se abre. */
  readonly rowOf: (item: T) => HrRow;
}

// shortcut: al girar el celular se cambia de tabla a filas y se pierde lo escrito en un formulario
// dentro de la celda; si una tabla llega a tener formularios largos, pasarlos a una ventana.
export function RecordTable<T>(props: RecordTableProps<T>): JSX.Element {
  const { label, headers, items, keyOf, cellsOf, rowOf } = props;
  const narrow = useSyncExternalStore(subscribe, isNarrow, () => false);
  if (narrow) return <HrRows label={label} items={items} empty="" keyOf={keyOf} rowOf={rowOf} />;
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <SimpleTable headers={headers} scrollLabel={label}>
        {items.map((item) => (
          <TableRow key={keyOf(item)}>
            {cellsOf(item).map((cell, index) => (
              <TableCell key={`${String(index)}-${headers[index] ?? ''}`}>{cell}</TableCell>
            ))}
          </TableRow>
        ))}
      </SimpleTable>
    </div>
  );
}
