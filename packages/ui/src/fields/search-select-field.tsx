'use client';

import { useState, type JSX, type KeyboardEvent } from 'react';

import { Input } from '../components/input.js';
import { cn } from '../lib/cn.js';
import { controlProps, FieldFrame, type FieldFrameProps } from './field-frame.js';
import type { SelectOption } from './select-field.js';

/** Cuántas opciones se muestran a la vez; con más, la persona sigue escribiendo. */
const VISIBLE = 50;

export interface SearchSelectFieldProps extends FieldFrameProps {
  readonly options: readonly SelectOption[];
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  /** Acepta también lo que se escriba si no está en la lista; el valor es entonces el texto. */
  readonly allowText?: boolean | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  /** Para los formularios que se leen con FormData. */
  readonly name?: string | undefined;
}

/** El texto sin tildes ni mayúsculas, para buscar. */
export function plainText(text: string): string {
  return text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Las opciones cuyo nombre contiene todas las palabras escritas, sin mirar tildes. */
function searchOptions(options: readonly SelectOption[], text: string): SelectOption[] {
  const words = plainText(text).split(/\s+/).filter(Boolean);
  return options.filter((option) => {
    const label = plainText(option.label);
    return words.every((word) => label.includes(word));
  });
}

interface Search {
  readonly shown: string;
  readonly active: number;
  readonly open: boolean;
  readonly matches: readonly SelectOption[];
  readonly show: () => void;
  readonly choose: (option: SelectOption | undefined) => void;
  readonly close: () => void;
  readonly type: (value: string) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
}

function useSearch(props: SearchSelectFieldProps): Search {
  /** Lo que se está escribiendo; null cuando el campo muestra la opción elegida. */
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const chosen = props.options.find((option) => option.value === props.value)?.label;
  const matches = searchOptions(props.options, text ?? '').slice(0, VISIBLE);
  const close = (): void => {
    setOpen(false);
    setText(null);
  };
  const choose = (option: SelectOption | undefined): void => {
    if (option !== undefined) props.onValueChange(option.value);
    close();
  };
  const type = (value: string): void => {
    setText(value);
    setActive(0);
    setOpen(true);
    if (props.allowText === true) props.onValueChange(value);
    else if (value === '') props.onValueChange('');
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(open ? Math.max(0, Math.min(matches.length - 1, active + step)) : 0);
      setOpen(true);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      choose(matches[active]);
    } else if (event.key === 'Escape' && open) {
      close();
    }
  };
  const shown = text ?? chosen ?? (props.allowText === true ? props.value : '');
  const show = (): void => {
    setOpen(true);
  };
  return { shown, active, open, show, matches, choose, close, type, onKeyDown };
}

const emptyText = ({ allowText }: SearchSelectFieldProps): string =>
  allowText === true ? 'Si no aparece en la lista, queda como lo escriba.' : 'No está en la lista.';

/** Lista con buscador: se escribe parte del nombre y se elige con el mouse o el teclado. */
export function SearchSelectField(props: SearchSelectFieldProps): JSX.Element {
  const search = useSearch(props);
  const listId = `${props.id}-lista`;
  const activeId = `${props.id}-opcion-${String(search.active)}`;
  return (
    <FieldFrame {...props}>
      <div className="relative">
        <Input
          {...controlProps(props)}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={search.open}
          aria-controls={search.open ? listId : undefined}
          aria-activedescendant={search.open && search.matches.length > 0 ? activeId : undefined}
          placeholder={props.placeholder ?? 'Escriba para buscar'}
          disabled={props.disabled}
          value={search.shown}
          onChange={(event) => {
            search.type(event.target.value);
          }}
          onClick={search.show}
          onKeyDown={search.onKeyDown}
          onBlur={search.close}
        />
        {props.name === undefined ? null : (
          <input type="hidden" name={props.name} value={props.value} />
        )}
        {search.open ? (
          <OptionList id={props.id} listId={listId} search={search} emptyText={emptyText(props)} />
        ) : null}
      </div>
    </FieldFrame>
  );
}

/** Deja a la vista la opción activa sin mover la página. */
function keepVisible(item: HTMLElement | null): void {
  const list = item?.parentElement;
  if (item && list) list.scrollTop = item.offsetTop - list.clientHeight / 2;
}

function OptionList(props: {
  readonly id: string;
  readonly listId: string;
  readonly search: Search;
  readonly emptyText: string;
}): JSX.Element {
  const { matches, active, choose } = props.search;
  return (
    <div
      id={props.listId}
      role="listbox"
      aria-label="Opciones"
      className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-card py-1 text-sm shadow-md"
    >
      {matches.length === 0 ? <p className="px-3 py-2">{props.emptyText}</p> : null}
      {matches.map((option, index) => (
        <div
          key={option.value}
          id={`${props.id}-opcion-${String(index)}`}
          ref={index === active ? keepVisible : null}
          role="option"
          tabIndex={-1}
          aria-selected={index === active}
          className={cn('cursor-pointer px-3 py-2', index === active && 'bg-muted')}
          onMouseDown={(event) => {
            // Antes de que el campo pierda el foco y cierre la lista.
            event.preventDefault();
            choose(option);
          }}
        >
          {option.label}
        </div>
      ))}
    </div>
  );
}
