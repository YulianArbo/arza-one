import type {
  OrgChart,
  OrgChartEdge,
  OrgChartEdgeKind,
  OrgChartNode,
  SaveOrgChartRequest,
} from '@arza/contracts';
import type { Edge } from '@xyflow/react';

import type { BoxData, BoxNode } from './org-chart-box';

// Conversión entre la vista guardada y el diagrama de React Flow (B49, E4): cada caja es un nodo con
// su posición y su tamaño, y cada línea, un conector escalonado; la funcional va punteada y gris,
// como en la leyenda del DC-SGC-001.

type LineData = Record<string, unknown> & { readonly kind: OrgChartEdgeKind };
export type Line = Edge<LineData>;

const LINE_STYLE: Readonly<Record<OrgChartEdgeKind, { stroke: string; strokeDasharray?: string }>> =
  {
    hierarchical: { stroke: '#0D1B2A' },
    functional: { stroke: '#6B7280', strokeDasharray: '6 4' },
  };

export function lineOf(edge: OrgChartEdge): Line {
  return {
    id: `${edge.source}>${edge.target}>${edge.kind}`,
    source: edge.source,
    target: edge.target,
    type: 'smoothstep',
    style: { ...LINE_STYLE[edge.kind], strokeWidth: 1.5 },
    data: { kind: edge.kind },
  };
}

export function boxOf(node: OrgChartNode, chart: OrgChart, editing: boolean): BoxNode {
  const data: BoxData = {
    box: node,
    occupants: node.position_id === null ? [] : (chart.occupants[node.position_id] ?? []),
    editing,
  };
  return {
    id: node.key,
    type: 'orgBox',
    position: { x: node.x, y: node.y },
    data,
    draggable: editing,
    connectable: editing,
    deletable: false,
  };
}

export function toFlow(chart: OrgChart, editing: boolean): { nodes: BoxNode[]; edges: Line[] } {
  return {
    nodes: chart.nodes.map((node) => boxOf(node, chart, editing)),
    edges: chart.edges.map(lineOf),
  };
}

/** La vista para guardar: cada caja con la posición a la que se arrastró. */
export function fromFlow(
  title: string,
  nodes: readonly BoxNode[],
  edges: readonly Line[],
): SaveOrgChartRequest {
  return {
    title,
    nodes: nodes.map((node) => ({
      ...node.data.box,
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
    })),
    edges: edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      kind: edge.data?.kind ?? 'hierarchical',
    })),
  };
}

/** Una caja nueva, como cargo con icono genérico, cerca del extremo superior izquierdo. */
export function newBox(existing: readonly BoxNode[]): OrgChartNode {
  const used = new Set(existing.map((node) => node.id));
  let index = existing.length + 1;
  while (used.has(`nueva-${String(index)}`)) index += 1;
  return {
    key: `nueva-${String(index)}`,
    kind: 'position',
    title: 'Nuevo cargo',
    subtitle: null,
    code: null,
    icon: 'user',
    fill_color: null,
    border_color: null,
    border_dashed: false,
    x: 40 + (index % 5) * 30,
    y: 40 + (index % 5) * 30,
    width: 260,
    height: 56,
    manual: 'pending',
    position_id: null,
    org_unit_id: null,
  };
}
