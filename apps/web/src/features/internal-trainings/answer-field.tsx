'use client';

import { QUESTION_BLANK, type ShownQuestion } from '@arza/contracts';
import { Checkbox, Radio, SelectField } from '@arza/ui';
import type { JSX, RefObject } from 'react';

// Una pregunta del cuestionario para quien la responde (B53): marcar, escoger la palabra, la pareja
// o el puesto. Todo se maneja con el teclado y con el dedo.

export type Selected = ShownQuestion['selected'];

interface AnswerProps {
  readonly question: ShownQuestion;
  readonly selected: Selected;
  readonly onChange: (selected: Selected) => void;
}

const HELP: Readonly<Record<ShownQuestion['kind'], string>> = {
  single: 'Marque una.',
  multiple: 'Marque todas las correctas.',
  true_false: 'Marque una.',
  complete: 'Escoja la palabra que completa la frase.',
  match: 'Escoja la pareja de cada elemento.',
  order: 'Escoja el puesto de cada paso.',
};

const EMPTY_CHOICE = { value: '', label: 'Seleccione…' };

export function isAnswered(selected: Selected | undefined): boolean {
  return selected?.some((one) => one !== null) ?? false;
}

function Choices({ question, selected, onChange }: AnswerProps): JSX.Element {
  const isMultiple = question.kind === 'multiple';
  const Choice = isMultiple ? Checkbox : Radio;
  return (
    <div className="grid gap-2">
      {question.options.map(({ id, text }) => (
        <label
          key={id}
          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 has-checked:border-primary has-checked:bg-muted"
        >
          <Choice
            name={question.id}
            className="size-5"
            checked={selected.includes(id)}
            onChange={(event) => {
              const others = isMultiple ? selected.filter((one) => one !== id) : [];
              onChange(event.target.checked ? [...others, id] : others);
            }}
          />
          <span className="min-w-0 wrap-anywhere">{text}</span>
        </label>
      ))}
    </div>
  );
}

/** Una lista por elemento, o una sola si se completa la frase. */
function Lists({ question, selected, onChange }: AnswerProps): JSX.Element {
  const isSingle = question.items.length === 0;
  const labels = isSingle ? ['Palabra que completa la frase'] : question.items;
  const options = question.options.map(({ id, text }) => ({ value: id, label: text }));
  return (
    <div className="grid gap-4">
      {labels.map((label, index) => (
        <SelectField
          key={label}
          id={`${question.id}-${String(index)}`}
          label={label}
          required={false}
          value={selected[index] ?? ''}
          options={[EMPTY_CHOICE, ...options]}
          onChange={(event) => {
            const value = event.target.value === '' ? null : event.target.value;
            if (isSingle) onChange(value === null ? [] : [value]);
            else onChange(labels.map((_, at) => (at === index ? value : (selected[at] ?? null))));
          }}
        />
      ))}
    </div>
  );
}

export function AnswerField(
  props: AnswerProps & { readonly heading: RefObject<HTMLHeadingElement | null> },
): JSX.Element {
  const { question, heading } = props;
  const isList = ['complete', 'match', 'order'].includes(question.kind);
  const id = `${question.id}-pregunta`;
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          ref={heading}
          id={id}
          tabIndex={-1}
          className="font-heading text-card-title font-semibold wrap-anywhere whitespace-pre-line outline-none"
        >
          {question.prompt.replace(QUESTION_BLANK, '______')}
        </h2>
        <p className="text-[0.8125rem] text-muted-foreground">{HELP[question.kind]}</p>
      </div>
      {isList ? <Lists {...props} /> : <Choices {...props} />}
    </div>
  );
}
