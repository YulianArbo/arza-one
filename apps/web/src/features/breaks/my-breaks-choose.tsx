'use client';

import { BREAK_POSTURES, type BreakMaterial } from '@arza/contracts';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SelectField,
} from '@arza/ui';
import { useState, type JSX } from 'react';

import type { AdminAction } from '../administration/admin-action';
import { FormError } from '../access/form-alert';
import { HrBlock } from '../hr/hr-block';
import { BreakFigure } from './break-figure';
import { minutesText } from './break-time';
import { MaterialLinks } from './material-links';

// «Escoja su pausa» (B53): el material publicado, con filtro por tipo.

/** «5 minutos, sin levantarse». */
export function materialSummary(material: Pick<BreakMaterial, 'minutes' | 'posture'>): string {
  const posture = BREAK_POSTURES[material.posture].toLocaleLowerCase('es-CO');
  return `${minutesText(material.minutes)}, ${posture}`;
}

function Tile(props: { readonly material: BreakMaterial; readonly onOpen: () => void }) {
  const { material } = props;
  const movement = material.steps.find((step) => step.movement !== 'calm')?.movement ?? 'calm';
  return (
    <button
      type="button"
      onClick={props.onOpen}
      className="hover-invert flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card text-left"
    >
      <span className="arza-stage h-36 pt-2">
        <BreakFigure movement={movement} posture={material.posture} className="h-34 w-auto" />
      </span>
      <span className="flex flex-col gap-1 p-4">
        <span className="font-semibold">{material.title}</span>
        <span className="text-sm text-muted-foreground">{materialSummary(material)}</span>
      </span>
    </button>
  );
}

/** Los pasos, la fuente y los enlaces de una rutina. */
export function MaterialBody({ material }: { readonly material: BreakMaterial }): JSX.Element {
  return (
    <>
      {material.steps.length === 0 ? null : (
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          {material.steps.map((step, index) => (
            <li key={`${String(index)}-${step.title}`}>
              {step.title}
              {step.detail === null ? null : (
                <span className="block text-sm text-muted-foreground">{step.detail}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="text-sm text-muted-foreground">
        {material.with_music ? 'Con música. ' : ''}Fuente o autor: {material.source}
      </p>
    </>
  );
}

function StartThis(props: {
  readonly material: BreakMaterial;
  readonly start: AdminAction<string, unknown>;
}): JSX.Element {
  const { material, start } = props;
  return (
    <>
      <Button
        type="button"
        size="lg"
        className="self-start"
        pending={start.pending}
        disabled={start.pending}
        onClick={() => {
          start.execute(material.id);
        }}
      >
        Hacer esta pausa
      </Button>
      {start.error === null ? null : <FormError error={start.error} />}
    </>
  );
}

function MaterialDialog(props: {
  readonly material: BreakMaterial;
  readonly start: AdminAction<string, unknown> | null;
  readonly onClose: () => void;
}): JSX.Element {
  const { material, start } = props;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{material.title}</DialogTitle>
          <DialogDescription>
            {material.type_label}. {materialSummary(material)}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <MaterialBody material={material} />
          <MaterialLinks material={material} />
          {start === null ? null : <StartThis material={material} start={start} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TypeFilter(props: {
  readonly materials: readonly BreakMaterial[];
  readonly value: string;
  readonly onChange: (type: string) => void;
}): JSX.Element {
  const types = new Map(props.materials.map((item) => [item.type, item.type_label]));
  return (
    <SelectField
      id="tipo-pausa"
      label="Para qué es"
      required={false}
      value={props.value}
      onChange={(event) => {
        props.onChange(event.target.value);
      }}
      options={[
        { value: '', label: 'Todas' },
        ...[...types].map(([value, label]) => ({ value, label })),
      ]}
    />
  );
}

export function ChooseBreak(props: {
  readonly materials: readonly BreakMaterial[];
  /** null: sin programa todavía no se pueden registrar pausas. */
  readonly start: AdminAction<string, unknown> | null;
}): JSX.Element {
  const { materials } = props;
  const [type, setType] = useState('');
  const [chosen, setChosen] = useState<BreakMaterial | null>(null);
  const shown = materials.filter((item) => type === '' || item.type === type);
  const close = () => {
    setChosen(null);
  };
  return (
    <HrBlock id="escoger-pausa" title="Escoja su pausa">
      {materials.length === 0 ? (
        <p className="text-muted-foreground">SST aún no ha publicado rutinas.</p>
      ) : (
        <>
          <TypeFilter materials={materials} value={type} onChange={setType} />
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {shown.map((material) => (
              <li key={material.id}>
                <Tile
                  material={material}
                  onOpen={() => {
                    setChosen(material);
                  }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {chosen === null ? null : (
        <MaterialDialog material={chosen} start={props.start} onClose={close} />
      )}
    </HrBlock>
  );
}
