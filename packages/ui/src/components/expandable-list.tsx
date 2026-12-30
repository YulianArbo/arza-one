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
import { ChangeMark } from './change-mark.js';

// Lista de filas que se abren (28/12/2026): al tocar una se llena con el color del módulo y muestra
// sus datos y acciones. Una abierta a la vez.

interface OpenRow {
  readonly open: string | null;
  readonly setOpen: (id: string | null) => void;
}

const OpenRowContext = createContext<OpenRow>({ open: null, setOpen: () => undefined });

const GroupContext = createContext<OpenRow | null>(null);

/** Varias listas que se comportan como una: al abrir una fila se cierra la que estaba abierta. */
export function ExpandableGroup({ children }: { readonly children: ReactNode }): JSX.Element {
  const [open, setOpen] = useState<string | null>(null);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <GroupContext value={value}>{children}</GroupContext>;
}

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
  const own = useMemo(() => ({ open, setOpen }), [open]);
  const group = useContext(GroupContext);
  return (
    <OpenRowContext value={group ?? own}>
      {/* Una lista dentro de una fila abierta es otra lista: no hereda el grupo. */}
      <GroupContext value={null}>
        <ul
          aria-label={props.label}
          className={cn('divide-y overflow-hidden rounded-xl border bg-card', props.className)}
        >
          {props.children}
        </ul>
      </GroupContext>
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
  /** Datos y acciones; se pintan solo con la fila abierta. Sin ellos, la fila no se abre. */
  readonly children?: ReactNode;
  /** Lo que se vigila de la fila: cuando cambia, la franja del módulo pasa una vez sobre ella. */
  readonly mark?: string | undefined;
}

function RowSummary({ code, title, detail, status }: ExpandableRowProps): JSX.Element {
  return (
    <>
      {code ? (
        <span className="max-w-30 min-w-6 sm:max-w-36 shrink-0 text-[0.8125rem] font-semibold wrap-anywhere text-muted-foreground tabular-nums">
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

const ROW = 'flex min-h-15 w-full items-center gap-3 px-4 py-3 text-left';

/** Fila que solo informa: no hay nada más que mostrar ni que hacer. */
function PlainRow(props: ExpandableRowProps): JSX.Element {
  return (
    <div className={ROW}>
      <RowSummary {...props} />
    </div>
  );
}

function OpeningRow(props: ExpandableRowProps): JSX.Element {
  const list = useContext(OpenRowContext);
  const panelId = useId();
  const expanded = list.open === props.id;
  return (
    <>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        onClick={() => {
          list.setOpen(expanded ? null : props.id);
        }}
        className={cn('arza-sweep', ROW)}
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
    </>
  );
}

export function ExpandableRow(props: ExpandableRowProps): JSX.Element {
  const Row = props.children ? OpeningRow : PlainRow;
  return (
    <li>
      <ChangeMark value={props.mark ?? null}>
        <Row {...props} />
      </ChangeMark>
    </li>
  );
}
