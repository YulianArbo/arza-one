'use client';

import type { TrainingQuestionKind } from '@arza/contracts';
import { Button, Checkbox, Input, Radio } from '@arza/ui';
import type { JSX } from 'react';

import { EMPTY_ROW, type DraftRow, type QuestionDraft } from './question-draft';

// Opciones, parejas o pasos de una pregunta que se está escribiendo (B53).

const MAX_ROWS = 10;
const MIN_ROWS = 2;

type RowsKind = Exclude<TrainingQuestionKind, 'true_false'>;

const HELP: Readonly<Record<RowsKind, string>> = {
  single: 'Escriba las opciones y marque la correcta.',
  multiple: 'Escriba las opciones y marque todas las correctas.',
  complete: 'Escriba las palabras para escoger y marque la correcta.',
  match: 'Escriba cada elemento con su pareja. A la persona le salen mezclados.',
  order: 'Escriba los pasos en el orden correcto. A la persona le salen mezclados.',
};

const NOUN: Readonly<Record<RowsKind, string>> = {
  single: 'Opción',
  multiple: 'Opción',
  complete: 'Palabra',
  match: 'Elemento',
  order: 'Paso',
};

interface RowProps {
  readonly kind: RowsKind;
  readonly row: DraftRow;
  readonly number: number;
  readonly onChange: (row: DraftRow) => void;
  readonly onMark: (correct: boolean) => void;
  readonly onRemove: (() => void) | null;
}

/** Círculo si solo una es correcta; casilla si pueden ser varias. */
function Mark({ kind, row, number, onMark }: RowProps): JSX.Element {
  if (kind === 'match' || kind === 'order') {
    return <span className="w-6 text-sm font-semibold">{number}.</span>;
  }
  const Choice = kind === 'multiple' ? Checkbox : Radio;
  const id = `pregunta-correcta-${String(number)}`;
  return (
    <label htmlFor={id} className="flex size-11 shrink-0 items-center justify-center">
      <span className="sr-only">{`${NOUN[kind]} ${String(number)} es correcta`}</span>
      <Choice
        id={id}
        name="pregunta-correcta"
        checked={row.correct}
        onChange={(event) => {
          onMark(event.target.checked);
        }}
      />
    </label>
  );
}

function RowFields(props: RowProps): JSX.Element {
  const { kind, row, number, onChange, onRemove } = props;
  const name = `${NOUN[kind]} ${String(number)}`;
  return (
    <li className="flex items-center gap-2">
      <Mark {...props} />
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
        <Input
          aria-label={name}
          placeholder={kind === 'match' ? 'Elemento' : undefined}
          value={row.text}
          onChange={(event) => {
            onChange({ ...row, text: event.target.value });
          }}
        />
        {kind === 'match' ? (
          <Input
            aria-label={`Pareja de ${name.toLocaleLowerCase('es')}`}
            placeholder="Pareja"
            value={row.match}
            onChange={(event) => {
              onChange({ ...row, match: event.target.value });
            }}
          />
        ) : null}
      </div>
      {onRemove === null ? null : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={`Quitar ${name.toLocaleLowerCase('es')}`}
          onClick={onRemove}
        >
          Quitar
        </Button>
      )}
    </li>
  );
}

/** Al marcar una, en las de una sola respuesta se desmarcan las demás. */
function marked(kind: RowsKind, rows: readonly DraftRow[], at: number, correct: boolean) {
  return rows.map((row, index) => {
    if (index === at) return { ...row, correct };
    return kind === 'multiple' ? row : { ...row, correct: false };
  });
}

function Problem({ text }: { readonly text: string | undefined }): JSX.Element | null {
  return text === undefined ? null : <p className="text-sm text-destructive">{text}</p>;
}

interface RowsProps {
  readonly kind: RowsKind;
  readonly rows: QuestionDraft['rows'];
  readonly problems: Readonly<Record<string, string>>;
  readonly onChange: (rows: readonly DraftRow[]) => void;
}

function RowList({ kind, rows, onChange }: RowsProps): JSX.Element {
  const without = (index: number) => () => {
    onChange(rows.filter((_, at) => at !== index));
  };
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row, index) => (
        <RowFields
          key={String(index)}
          kind={kind}
          row={row}
          number={index + 1}
          onChange={(changed) => {
            onChange(rows.map((one, at) => (at === index ? changed : one)));
          }}
          onMark={(correct) => {
            onChange(marked(kind, rows, index, correct));
          }}
          onRemove={rows.length <= MIN_ROWS ? null : without(index)}
        />
      ))}
    </ul>
  );
}

export function QuestionRows(props: RowsProps): JSX.Element {
  const { kind, rows, problems, onChange } = props;
  return (
    <fieldset id="pregunta-options" tabIndex={-1} className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Respuestas</legend>
      <p className="text-[0.8125rem] text-muted-foreground">{HELP[kind]}</p>
      <RowList {...props} />
      <Problem text={problems['options']} />
      <Problem text={problems['correct']} />
      {rows.length >= MAX_ROWS ? null : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() => {
            onChange([...rows, EMPTY_ROW]);
          }}
        >
          Agregar {NOUN[kind].toLocaleLowerCase('es')}
        </Button>
      )}
    </fieldset>
  );
}
