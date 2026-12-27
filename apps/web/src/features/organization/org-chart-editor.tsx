'use client';

import {
  ORG_CHART_EDGE_KINDS,
  ORG_CHART_ICONS,
  ORG_CHART_MANUAL_STATES,
  ORG_CHART_NODE_KINDS,
  type OrgChartEdgeKind,
  type OrgChartNode,
} from '@arza/contracts';
import { Button, SelectField } from '@arza/ui';
import { Trash2 } from 'lucide-react';
import type { JSX } from 'react';

import { TextInput } from './record-dialog';

// Panel para editar lo elegido en el diagrama (B49, E4): los textos, el tipo, el icono y el estado
// del manual de una caja, o el tipo de una línea; y quitarla. Los cambios se guardan juntos con
// «Guardar».

const entries = <K extends string>(labels: Readonly<Record<K, string>>) =>
  (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

const KIND_OPTIONS = entries(ORG_CHART_NODE_KINDS);
const EDGE_OPTIONS = entries(ORG_CHART_EDGE_KINDS);
const ICON_OPTIONS = [
  { value: '', label: 'Sin icono' },
  ...ORG_CHART_ICONS.map((icon) => ({ value: icon, label: icon })),
];

const MANUALS = entries(ORG_CHART_MANUAL_STATES);

/** El valor elegido en la lista, si es uno de los permitidos. */
const kindOf = (value: string) => KIND_OPTIONS.find((o) => o.value === value)?.value;
const edgeKindOf = (value: string) => EDGE_OPTIONS.find((o) => o.value === value)?.value;
const iconOf = (value: string) => ORG_CHART_ICONS.find((icon) => icon === value) ?? null;
const manualOf = (value: string) => MANUALS.find((o) => o.value === value)?.value ?? null;

export interface NodeEditorProps {
  readonly node: OrgChartNode;
  readonly onChange: (patch: Partial<OrgChartNode>) => void;
  readonly onDelete: () => void;
}

function TextFields({ node, onChange }: Omit<NodeEditorProps, 'onDelete'>): JSX.Element {
  const text = (value: string) => (value.trim() === '' ? null : value);
  return (
    <>
      <TextInput
        id="caja-titulo"
        label="Título"
        value={node.title}
        maxLength={160}
        onValue={(title) => {
          onChange({ title });
        }}
      />
      <TextInput
        id="caja-detalle"
        label="Detalle (opcional)"
        value={node.subtitle ?? ''}
        maxLength={200}
        onValue={(value) => {
          onChange({ subtitle: text(value) });
        }}
      />
      <TextInput
        id="caja-codigo"
        label="Código (opcional)"
        hint="El del manual de funciones (FT-GTH-028) o el de la unidad (TEC-1)."
        value={node.code ?? ''}
        maxLength={40}
        onValue={(value) => {
          onChange({ code: text(value) });
        }}
      />
    </>
  );
}

function ChoiceFields({ node, onChange }: Omit<NodeEditorProps, 'onDelete'>): JSX.Element {
  return (
    <>
      <SelectField
        id="caja-tipo"
        label="Tipo"
        value={node.kind}
        options={KIND_OPTIONS}
        onChange={(event) => {
          onChange({ kind: kindOf(event.target.value) ?? node.kind });
        }}
      />
      <SelectField
        id="caja-icono"
        label="Icono"
        required={false}
        value={node.icon ?? ''}
        options={ICON_OPTIONS}
        onChange={(event) => {
          onChange({ icon: iconOf(event.target.value) });
        }}
      />
      <SelectField
        id="caja-manual"
        label="Manual de funciones"
        required={false}
        value={node.manual ?? ''}
        options={[{ value: '', label: 'No aplica' }, ...MANUALS]}
        onChange={(event) => {
          onChange({ manual: manualOf(event.target.value) });
        }}
      />
    </>
  );
}

export function NodeEditor(props: NodeEditorProps): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Caja elegida</h3>
      <TextFields node={props.node} onChange={props.onChange} />
      <ChoiceFields node={props.node} onChange={props.onChange} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={props.onDelete}
      >
        <Trash2 aria-hidden="true" />
        Quitar la caja
      </Button>
    </div>
  );
}

export function EdgeEditor(props: {
  readonly kind: OrgChartEdgeKind;
  readonly onKind: (kind: OrgChartEdgeKind) => void;
  readonly onDelete: () => void;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Línea elegida</h3>
      <SelectField
        id="linea-tipo"
        label="Tipo de línea"
        value={props.kind}
        options={EDGE_OPTIONS}
        onChange={(event) => {
          props.onKind(edgeKindOf(event.target.value) ?? props.kind);
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={props.onDelete}
      >
        <Trash2 aria-hidden="true" />
        Quitar la línea
      </Button>
    </div>
  );
}
