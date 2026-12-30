'use client';

import { ChevronDown } from 'lucide-react';
import {
  createContext,
  useContext,
  useId,
  useMemo,
  useState,
  type JSX,
  type ReactNode,
} from 'react';

import { cn } from '../lib/cn.js';

// Lista de filas que se abren (28/12/2026): al tocar una se llena con el color del módulo y muestra
// sus datos y acciones. Una abierta a la vez.

interface OpenRow {
  readonly open: string | null;
  readonly setOpen: (id: string | null) => void;
}

const OpenRowContext = createContext<OpenRow>({ open: null, setOpen: () => undefined });

export interface ExpandableListProps {
  /** Nombre de la lista para el lector de pantalla. */
  readonly label: string;
  /** Fila abierta al llegar. */
  readonly initialOpen?: string | undefined;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

export function ExpandableList(props: ExpandableListProps): JSX.Element {
  const [open, setOpen] = useState<string | null>(props.initialOpen ?? null);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return (
    <OpenRowContext value={value}>
      <ul
        aria-label={props.label}
        className={cn('divide-y overflow-hidden rounded-xl border bg-card', props.className)}
      >
        {props.children}
      </ul>
    </OpenRowContext>
  );
}

export interface ExpandableRowProps {
  /** Identificador del registro, único en la lista. */
  readonly id: string;
  /** Código o número, a la izquierda. */
  readonly code?: ReactNode;
  readonly title: ReactNode;
  readonly detail?: ReactNode;
  /** Estado (`Badge`), a la derecha. */
  readonly status?: ReactNode;
  /** Datos y acciones; se pintan solo con la fila abierta. */
  readonly children: ReactNode;
}

function RowSummary({ code, title, detail, status }: ExpandableRowProps): JSX.Element {
  return (
    <>
      {code ? (
        <span className="max-w-26 min-w-6 shrink-0 text-[0.8125rem] font-semibold wrap-anywhere text-muted-foreground tabular-nums">
          {code}
        </span>
      ) : null}{' '}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold wrap-anywhere">{title}</span>{' '}
          {detail ? (
            <span className="text-[0.8125rem] wrap-anywhere text-muted-foreground">{detail}</span>
          ) : null}
        </span>{' '}
        {status ? <span className="shrink-0 max-sm:mt-1">{status}</span> : null}
      </span>
    </>
  );
}

export function ExpandableRow(props: ExpandableRowProps): JSX.Element {
  const list = useContext(OpenRowContext);
  const panelId = useId();
  const expanded = list.open === props.id;
  return (
    <li>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        onClick={() => {
          list.setOpen(expanded ? null : props.id);
        }}
        className="arza-sweep flex min-h-15 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <RowSummary {...props} />
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'size-4.5 shrink-0 text-muted-foreground transition-transform duration-300',
            expanded && 'rotate-180',
          )}
        />
      </button>
      {expanded ? (
        <div id={panelId} className="arza-reveal flex flex-col gap-4 p-4">
          {props.children}
        </div>
      ) : null}
    </li>
  );
}
