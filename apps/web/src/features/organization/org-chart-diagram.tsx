'use client';

import type { OrgChart, OrgChartEdgeKind, OrgChartNode } from '@arza/contracts';
import { Button, cn } from '@arza/ui';
import {
  addEdge,
  Background,
  Controls,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Pencil, Plus } from 'lucide-react';
import { useState, type JSX } from 'react';

import { FormError } from '../access/form-alert';
import { OrgBox, type BoxNode } from './org-chart-box';
import { EdgeEditor, NodeEditor } from './org-chart-editor';
import { boxOf, fromFlow, lineOf, newBox, toFlow, type Line } from './org-chart-flow';
import { useSaveOrgChart } from './org-chart-queries';

// Diagrama del organigrama (B49, E4) con React Flow: todos lo ven, lo acercan y lo recorren; con
// permiso, «Editar diagrama» permite arrastrar, agregar y unir cajas, cambiar sus textos e iconos y
// guardar. Si otra persona guardó antes, la API responde que la versión cambió. Quien lo usa le da
// como clave el id y la versión de la vista: con otra versión, el diagrama empieza de nuevo.

const NODE_TYPES = { orgBox: OrgBox };

type Selection = { readonly type: 'node' | 'edge'; readonly id: string } | null;

function useFlow(chart: OrgChart) {
  const initial = toFlow(chart, false);
  const [nodes, setNodes, onNodesChange] = useNodesState<BoxNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Line>(initial.edges);
  const reset = (editing: boolean): void => {
    const flow = toFlow(chart, editing);
    setNodes(flow.nodes);
    setEdges(flow.edges);
  };
  return { nodes, edges, setNodes, setEdges, onNodesChange, onEdgesChange, reset };
}

function useEditor(chart: OrgChart) {
  const flow = useFlow(chart);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Selection>(null);
  const toggle = (on: boolean): void => {
    flow.reset(on);
    setEditing(on);
    setSelected(null);
  };
  return { ...flow, editing, selected, setSelected, toggle };
}

type Editor = ReturnType<typeof useEditor>;

function updateBox(editor: Editor, key: string, patch: Partial<OrgChartNode>): void {
  editor.setNodes((nodes) =>
    nodes.map((node) =>
      node.id === key
        ? { ...node, data: { ...node.data, box: { ...node.data.box, ...patch } } }
        : node,
    ),
  );
}

function removeBox(editor: Editor, key: string): void {
  editor.setNodes((nodes) => nodes.filter((node) => node.id !== key));
  editor.setEdges((edges) => edges.filter((edge) => edge.source !== key && edge.target !== key));
  editor.setSelected(null);
}

function setLineKind(editor: Editor, id: string, kind: OrgChartEdgeKind): void {
  editor.setEdges((edges) =>
    edges.map((edge) =>
      edge.id === id ? lineOf({ source: edge.source, target: edge.target, kind }) : edge,
    ),
  );
  editor.setSelected(null);
}

function SelectionPanel({ editor }: { readonly editor: Editor }): JSX.Element | null {
  const { selected } = editor;
  if (selected === null) {
    return (
      <p className="text-sm text-muted-foreground">Elija una caja o una línea para editarla.</p>
    );
  }
  if (selected.type === 'node') {
    const node = editor.nodes.find((n) => n.id === selected.id);
    if (node === undefined) return null;
    return (
      <NodeEditor
        node={node.data.box}
        onChange={(patch) => {
          updateBox(editor, node.id, patch);
        }}
        onDelete={() => {
          removeBox(editor, node.id);
        }}
      />
    );
  }
  const edge = editor.edges.find((e) => e.id === selected.id);
  if (edge === undefined) return null;
  return (
    <EdgeEditor
      kind={edge.data?.kind ?? 'hierarchical'}
      onKind={(kind) => {
        setLineKind(editor, edge.id, kind);
      }}
      onDelete={() => {
        editor.setEdges((edges) => edges.filter((e) => e.id !== edge.id));
        editor.setSelected(null);
      }}
    />
  );
}

interface ToolbarProps {
  readonly chart: OrgChart;
  readonly editor: Editor;
}

function EditingBar({ chart, editor }: ToolbarProps): JSX.Element {
  const save = useSaveOrgChart(chart, () => {
    editor.toggle(false);
  });
  const add = (): void => {
    const box = newBox(editor.nodes);
    editor.setNodes((nodes) => [...nodes, boxOf(box, chart, true)]);
    editor.setSelected({ type: 'node', id: box.key });
  };
  const store = (): void => {
    save.execute(fromFlow(chart.title, editor.nodes, editor.edges));
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={add}>
        <Plus aria-hidden="true" />
        Agregar caja
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          editor.toggle(false);
        }}
      >
        Cancelar
      </Button>
      <Button type="button" size="sm" disabled={save.pending} onClick={store}>
        {save.pending ? 'Guardando…' : 'Guardar'}
      </Button>
      {save.error === null ? null : <FormError error={save.error} />}
      {save.dialog}
    </div>
  );
}

function Toolbar({ chart, editor }: ToolbarProps): JSX.Element | null {
  if (!chart.can_edit) return null;
  if (editor.editing) return <EditingBar chart={chart} editor={editor} />;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="self-start"
      onClick={() => {
        editor.toggle(true);
      }}
    >
      <Pencil aria-hidden="true" />
      Editar diagrama
    </Button>
  );
}

/** Lista para lectores de pantalla: cada caja con su tipo, en el orden del diagrama. */
function ScreenReaderList({ chart }: { readonly chart: OrgChart }): JSX.Element {
  return (
    <ul className="sr-only" aria-label={`Cajas de ${chart.title}`}>
      {chart.nodes.map((node) => (
        <li key={node.key}>{[node.title, node.code, node.subtitle].filter(Boolean).join(' · ')}</li>
      ))}
    </ul>
  );
}

/** Unir dos cajas (con línea jerárquica) y elegir una caja o una línea, solo al editar. */
function canvasHandlers(editor: Editor) {
  const connect = (connection: Connection): void => {
    const line = lineOf({
      source: connection.source,
      target: connection.target,
      kind: 'hierarchical',
    });
    editor.setEdges((edges) => addEdge(line, edges));
  };
  const choose = (type: 'node' | 'edge', id: string): void => {
    if (editor.editing) editor.setSelected({ type, id });
  };
  return { connect, choose };
}

function Canvas({ chart, editor }: ToolbarProps): JSX.Element {
  const { connect, choose } = canvasHandlers(editor);
  return (
    <div
      className="h-[70vh] min-h-96 overflow-hidden rounded-xl border bg-white"
      role="figure"
      aria-label={'Diagrama: ' + chart.title}
    >
      <ReactFlow
        nodes={editor.nodes}
        edges={editor.edges}
        nodeTypes={NODE_TYPES}
        onNodesChange={editor.onNodesChange}
        onEdgesChange={editor.onEdgesChange}
        {...(editor.editing ? { onConnect: connect } : {})}
        onNodeClick={(_event, node) => {
          choose('node', node.id);
        }}
        onEdgeClick={(_event, edge) => {
          choose('edge', edge.id);
        }}
        nodesDraggable={editor.editing}
        nodesConnectable={editor.editing}
        elementsSelectable={editor.editing}
        fitView
        minZoom={0.1}
        proOptions={{ hideAttribution: true }}
        style={{ backgroundColor: '#FFFFFF' }}
      >
        <Background gap={24} bgColor="#FFFFFF" color="#CBD5E1" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

export function OrgChartDiagram({ chart }: { readonly chart: OrgChart }): JSX.Element {
  const editor = useEditor(chart);
  return (
    <div className="flex flex-col gap-3">
      <Toolbar chart={chart} editor={editor} />
      <div className={cn('grid gap-4', editor.editing && 'lg:grid-cols-[minmax(0,1fr)_18rem]')}>
        <Canvas chart={chart} editor={editor} />
        {editor.editing ? <SelectionPanel editor={editor} /> : null}
      </div>
      <ScreenReaderList chart={chart} />
    </div>
  );
}
