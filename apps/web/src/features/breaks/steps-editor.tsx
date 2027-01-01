'use client';

import { BREAK_MOVEMENTS, type BreakStep } from '@arza/contracts';
import { Button, FormField, SelectField } from '@arza/ui';
import type { JSX } from 'react';

import { optionsOf, orNull } from '../hr/hr-dialog';

const MAX_STEPS = 12;
const EMPTY: BreakStep = { title: '', detail: null, movement: 'calm' };

function MovementField(props: {
  readonly id: string;
  readonly value: BreakStep['movement'];
  readonly onChange: (movement: BreakStep['movement']) => void;
}): JSX.Element {
  return (
    <SelectField
      id={`${props.id}-figura`}
      label="Movimiento de la figura"
      value={props.value}
      options={optionsOf(BREAK_MOVEMENTS)}
      onChange={(event) => {
        props.onChange(event.target.value as BreakStep['movement']);
      }}
    />
  );
}

function StepText(props: {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}): JSX.Element {
  return (
    <FormField
      id={props.id}
      label={props.label}
      value={props.value}
      onChange={(event) => {
        props.onChange(event.target.value);
      }}
    />
  );
}

function RemoveStep(props: {
  readonly number: number;
  readonly onRemove: () => void;
}): JSX.Element {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="self-start"
      aria-label={`Quitar el paso ${String(props.number)}`}
      onClick={props.onRemove}
    >
      Quitar
    </Button>
  );
}

function StepFields(props: {
  readonly step: BreakStep;
  readonly number: number;
  readonly onChange: (step: BreakStep) => void;
  readonly onRemove: () => void;
}): JSX.Element {
  const { step, number, onChange } = props;
  const id = `paso-${String(number)}`;
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">Paso {number}</legend>
      <StepText
        id={`${id}-titulo`}
        label="Qué hacer"
        value={step.title}
        onChange={(title) => {
          onChange({ ...step, title });
        }}
      />
      <StepText
        id={`${id}-detalle`}
        label="Detalle (opcional)"
        value={step.detail ?? ''}
        onChange={(detail) => {
          onChange({ ...step, detail: orNull(detail) });
        }}
      />
      <MovementField
        id={id}
        value={step.movement}
        onChange={(movement) => {
          onChange({ ...step, movement });
        }}
      />
      <RemoveStep number={number} onRemove={props.onRemove} />
    </fieldset>
  );
}

/** Pasos de una rutina: el tiempo se reparte por igual entre ellos. */
export function StepsEditor(props: {
  readonly steps: readonly BreakStep[];
  readonly onChange: (steps: readonly BreakStep[]) => void;
}): JSX.Element {
  const { steps, onChange } = props;
  return (
    <section id="hr-steps" aria-label="Pasos" className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Pasos</h3>
      <p className="text-sm text-muted-foreground">
        El reloj reparte la duración por igual entre los pasos. Sin pasos, adjunte un archivo o un
        video.
      </p>
      {steps.map((step, index) => (
        <StepFields
          key={String(index)}
          step={step}
          number={index + 1}
          onChange={(changed) => {
            onChange(steps.map((item, at) => (at === index ? changed : item)));
          }}
          onRemove={() => {
            onChange(steps.filter((_, at) => at !== index));
          }}
        />
      ))}
      {steps.length >= MAX_STEPS ? null : (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => {
            onChange([...steps, EMPTY]);
          }}
        >
          Agregar paso
        </Button>
      )}
    </section>
  );
}
