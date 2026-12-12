import { z } from 'zod';

// Organigrama como diagrama (B49, etapa E4): vistas del DC-SGC-001 (la general y una por
// gerencia) con sus cajas y líneas, editables con permiso. Cada caja puede enlazarse a un cargo o
// a un proceso o área reales; la ubicación, el icono y los colores son los del original.

/** Tipos de caja, con su nombre visible. */
export const ORG_CHART_NODE_KINDS = {
  governance: 'Órgano de gobierno',
  external: 'Externo',
  participation: 'Órgano de participación',
  process: 'Proceso o gerencia',
  unit: 'Unidad',
  position: 'Cargo',
  label: 'Rótulo',
} as const;

export type OrgChartNodeKind = keyof typeof ORG_CHART_NODE_KINDS;

/** Líneas: autoridad jerárquica (continua) o relación funcional, de asesoría o de participación. */
export const ORG_CHART_EDGE_KINDS = {
  hierarchical: 'Autoridad jerárquica',
  functional: 'Relación funcional',
} as const;

export type OrgChartEdgeKind = keyof typeof ORG_CHART_EDGE_KINDS;

/** Estado del manual de funciones de un cargo, como en la leyenda del original. */
export const ORG_CHART_MANUAL_STATES = {
  ready: 'Cargo con manual de funciones',
  pending: 'Manual pendiente',
} as const;

export type OrgChartManualState = keyof typeof ORG_CHART_MANUAL_STATES;

/**
 * Iconos permitidos: los 77 del DC-SGC-001 (Lucide) y cuatro genéricos para tipos nuevos
 * (decisión 12). Se guardan por nombre; la web los dibuja con la misma librería.
 */
export const ORG_CHART_ICONS = [
  'archive',
  'badge-check',
  'banknote',
  'bot',
  'briefcase',
  'briefcase-business',
  'bug',
  'building-2',
  'calculator',
  'chart-bar',
  'chart-line',
  'chart-pie',
  'clipboard-check',
  'clipboard-list',
  'cloud-cog',
  'code-xml',
  'coins',
  'contact',
  'cpu',
  'crown',
  'database',
  'file-check',
  'file-spreadsheet',
  'file-text',
  'folder-archive',
  'folder-kanban',
  'git-branch',
  'graduation-cap',
  'hand-coins',
  'handshake',
  'hard-hat',
  'headset',
  'heart-handshake',
  'heart-pulse',
  'id-card',
  'kanban',
  'landmark',
  'layers',
  'life-buoy',
  'lightbulb',
  'list-checks',
  'mail',
  'medal',
  'megaphone',
  'message-square',
  'monitor',
  'network',
  'notebook-pen',
  'package-check',
  'palette',
  'pen-tool',
  'phone',
  'receipt',
  'receipt-text',
  'refresh-ccw',
  'repeat',
  'rocket',
  'scale',
  'search-check',
  'server',
  'server-cog',
  'shield-alert',
  'shield-check',
  'shopping-cart',
  'siren',
  'smartphone',
  'sparkles',
  'spray-can',
  'sprout',
  'stamp',
  'target',
  'trending-up',
  'user-round-check',
  'user-search',
  'users',
  'wallet',
  'workflow',
  'circle',
  'user',
  'building',
  'folder',
] as const;

export type OrgChartIcon = (typeof ORG_CHART_ICONS)[number];

export const orgChartIconSchema = z.enum(ORG_CHART_ICONS);

const colorSchema = z
  .string()
  .regex(/^#[0-9A-F]{6}$/u, 'Use un color como #0066FF')
  .nullable()
  .default(null);

const coordinate = z.number().int().min(-20_000).max(20_000);

export const orgChartNodeKeySchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,39}$/u, 'Use minúsculas, números y guiones')
  .describe('Identificador de la caja dentro de la vista');

export const orgChartNodeSchema = z.strictObject({
  key: orgChartNodeKeySchema,
  kind: z.enum(Object.keys(ORG_CHART_NODE_KINDS) as [OrgChartNodeKind, ...OrgChartNodeKind[]]),
  title: z.string().trim().min(1).max(160),
  subtitle: z.string().trim().max(200).nullable().default(null),
  code: z.string().trim().max(40).nullable().default(null).describe('FT-GTH-028 o TEC-1'),
  icon: orgChartIconSchema.nullable().default(null),
  fill_color: colorSchema,
  border_color: colorSchema,
  border_dashed: z.boolean().default(false),
  x: coordinate,
  y: coordinate,
  width: z.number().int().min(40).max(2000),
  height: z.number().int().min(16).max(1000),
  manual: z
    .enum(Object.keys(ORG_CHART_MANUAL_STATES) as [OrgChartManualState, ...OrgChartManualState[]])
    .nullable()
    .default(null)
    .describe('Solo en cargos'),
  position_id: z.uuid().nullable().default(null).describe('Cargo real que representa'),
  org_unit_id: z.uuid().nullable().default(null).describe('Proceso o área real que representa'),
});

export const orgChartEdgeSchema = z.strictObject({
  source: orgChartNodeKeySchema,
  target: orgChartNodeKeySchema,
  kind: z.enum(Object.keys(ORG_CHART_EDGE_KINDS) as [OrgChartEdgeKind, ...OrgChartEdgeKind[]]),
});

/** Revisa que las cajas no se repitan y que cada línea una dos cajas distintas que existen. */
function consistent(
  value: { readonly nodes: readonly OrgChartNode[]; readonly edges: readonly OrgChartEdge[] },
  context: z.RefinementCtx,
): void {
  const keys = new Set<string>();
  value.nodes.forEach((node, index) => {
    if (keys.has(node.key)) {
      context.addIssue({
        code: 'custom',
        path: ['nodes', index, 'key'],
        message: 'Caja repetida.',
      });
    }
    keys.add(node.key);
  });
  const lines = new Set<string>();
  value.edges.forEach((edge, index) => {
    const path = ['edges', index];
    if (!keys.has(edge.source) || !keys.has(edge.target)) {
      context.addIssue({ code: 'custom', path, message: 'La línea une una caja que no existe.' });
    } else if (edge.source === edge.target) {
      context.addIssue({ code: 'custom', path, message: 'Una línea une dos cajas distintas.' });
    }
    const line = `${edge.source}>${edge.target}>${edge.kind}`;
    if (lines.has(line)) context.addIssue({ code: 'custom', path, message: 'Línea repetida.' });
    lines.add(line);
  });
}

export const saveOrgChartRequestSchema = z
  .strictObject({
    title: z.string().trim().min(3).max(160),
    nodes: z.array(orgChartNodeSchema).max(400),
    edges: z.array(orgChartEdgeSchema).max(800),
  })
  .superRefine(consistent);

export const createOrgChartRequestSchema = z.strictObject({
  key: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/u, 'Use minúsculas, números y guiones'),
  title: z.string().trim().min(3).max(160),
});

export const orgChartSummarySchema = z.object({
  id: z.uuid(),
  key: z.string(),
  title: z.string(),
  sort_order: z.number().int(),
  version: z.number().int().positive().describe('Versión para la cabecera If-Match'),
});

export const orgChartListResponseSchema = z.object({ data: z.array(orgChartSummarySchema) });

export const orgChartSchema = orgChartSummarySchema.extend({
  nodes: z.array(orgChartNodeSchema),
  edges: z.array(orgChartEdgeSchema),
  occupants: z
    .record(z.string(), z.array(z.string()))
    .describe('Personas activas de cada cargo enlazado, por position_id'),
  can_edit: z.boolean(),
});

export type OrgChartNode = z.infer<typeof orgChartNodeSchema>;
export type OrgChartEdge = z.infer<typeof orgChartEdgeSchema>;
export type SaveOrgChartRequest = z.infer<typeof saveOrgChartRequestSchema>;
export type CreateOrgChartRequest = z.infer<typeof createOrgChartRequestSchema>;
export type OrgChartSummary = z.infer<typeof orgChartSummarySchema>;
export type OrgChartListResponse = z.infer<typeof orgChartListResponseSchema>;
export type OrgChart = z.infer<typeof orgChartSchema>;
