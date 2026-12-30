import { cn } from '../lib/cn.js';
import {
  useEffect,
  useRef,
  useState,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';

// Pestañas de la ficha de un registro (numeral 16.3, B22B), con el patrón de pestañas de
// WAI-ARIA: flechas izquierda y derecha, Inicio y Fin; solo la pestaña activa recibe el foco con
// Tab. En celular, si no caben, se deslizan en una sola fila.

export interface SectionTab {
  readonly id: string;
  readonly label: string;
  readonly content: () => ReactNode;
  /** Cuántas cosas faltan; se muestra solo si es mayor que cero. */
  readonly pending?: number | undefined;
}

const MOVES: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

function tabClass(selected: boolean): string {
  return cn(
    'arza-tab arza-sweep -mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-200',
    selected
      ? 'border-primary text-primary'
      : 'border-transparent text-muted-foreground hover:text-foreground',
  );
}

interface TabListProps {
  readonly tabs: readonly SectionTab[];
  readonly label: string;
  readonly active: number;
  readonly onSelect: (index: number) => void;
}

/** Lo que falta en la pestaña, con su sentido para el lector de pantalla. */
function PendingCount({ count }: { readonly count: number }): JSX.Element | null {
  if (count <= 0) return null;
  return (
    <span className="arza-badge ml-2 inline-flex min-w-5 justify-center rounded-full bg-warning/12 px-1.5 text-xs leading-5 text-warning">
      <span className="sr-only">{` (${count === 1 ? 'falta' : 'faltan'} ${String(count)})`}</span>
      <span aria-hidden="true">{count}</span>
    </span>
  );
}

/** En celular las pestañas se deslizan: la activa queda siempre a la vista. */
function useCenteredTab(active: number): RefObject<HTMLDivElement | null> {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tab = list.current?.children[active];
    if (!list.current || !(tab instanceof HTMLElement)) return;
    list.current.scrollLeft = tab.offsetLeft - (list.current.clientWidth - tab.offsetWidth) / 2;
  }, [active]);
  return list;
}

interface TabKeys {
  readonly buttons: RefObject<(HTMLButtonElement | null)[]>;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

/** Flechas, Inicio y Fin: abren la pestaña y le pasan el foco. */
function useTabKeys({ tabs, active, onSelect }: TabListProps): TabKeys {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const move = MOVES[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = move(active, tabs.length);
    onSelect(next);
    buttons.current[next]?.focus();
  };
  return { buttons, onKeyDown };
}

function TabList(props: TabListProps): JSX.Element {
  const { tabs, label, active, onSelect } = props;
  const { buttons, onKeyDown } = useTabKeys(props);
  const list = useCenteredTab(active);
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      className="arza-tabs flex gap-1 overflow-x-auto border-b"
    >
      {tabs.map((tab, index) => (
        <button
          key={tab.id}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          type="button"
          role="tab"
          id={`pestana-${tab.id}`}
          aria-selected={index === active}
          aria-controls={`panel-${tab.id}`}
          tabIndex={index === active ? 0 : -1}
          onKeyDown={onKeyDown}
          onClick={() => {
            onSelect(index);
          }}
          className={tabClass(index === active)}
        >
          {tab.label}
          <PendingCount count={tab.pending ?? 0} />
        </button>
      ))}
    </div>
  );
}

export function SectionTabs(props: {
  readonly tabs: readonly SectionTab[];
  readonly label: string;
  /** Pestaña abierta, cuando la decide la pantalla; sin ella, la recuerda el componente. */
  readonly selected?: string | undefined;
  readonly onSelect?: (id: string) => void;
}): JSX.Element {
  const [own, setOwn] = useState(0);
  const chosen = props.tabs.findIndex((tab) => tab.id === props.selected);
  const active = chosen === -1 ? own : chosen;
  const select = (index: number): void => {
    setOwn(index);
    const tab = props.tabs[index];
    if (tab !== undefined) props.onSelect?.(tab.id);
  };
  const current = props.tabs[active];
  return (
    <div className="flex flex-col gap-5">
      <TabList tabs={props.tabs} label={props.label} active={active} onSelect={select} />
      {current === undefined ? null : (
        <div
          key={current.id}
          role="tabpanel"
          id={`panel-${current.id}`}
          aria-labelledby={`pestana-${current.id}`}
          className="arza-slides"
        >
          {current.content()}
        </div>
      )}
    </div>
  );
}
