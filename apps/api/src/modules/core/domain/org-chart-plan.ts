import type { OrgChartEdge, OrgChartNode } from '@arza/contracts';

// Plan de la estructura que se deduce del organigrama (B49, E4): procesos, áreas y cargos con su
// jefe directo, leídos de las cajas y de las líneas jerárquicas. No toca la base de datos: el caso
// de uso compara este plan con lo que ya existe y solo crea lo que falte.

export interface ChartView {
  readonly key: string;
  readonly processCode: string | null;
  readonly nodes: readonly OrgChartNode[];
  readonly edges: readonly OrgChartEdge[];
}

export interface PlannedUnit {
  readonly code: string;
  readonly name: string;
  readonly kind: 'process' | 'area';
  readonly parentCode: string | null;
}

/** Un cargo deseado; ref lo identifica dentro del plan («vista/caja»). */
export interface PlannedPosition {
  readonly ref: string;
  readonly name: string;
  readonly unitCode: string;
  readonly bossRef: string | null;
  /** Dirección o gerencia: se busca también por nombre en cualquier proceso. */
  readonly leader: boolean;
  readonly leads: string | null;
}

/** Qué representa cada caja: un cargo del plan y un proceso o área por código. */
export interface PlannedLink {
  readonly view: string;
  readonly node: string;
  readonly positionRef: string | null;
  readonly unitCode: string | null;
}

export interface StructurePlan {
  readonly units: readonly PlannedUnit[];
  readonly positions: readonly PlannedPosition[];
  readonly links: readonly PlannedLink[];
}

/** Proceso de la Dirección General, al que pertenecen la Dirección y su staff. */
export const DIRECTION_CODE = 'DG';

/** Nombre comparable: sin tildes, sin lo que va entre paréntesis o después de un guion largo. */
export function comparableName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+—.*$/u, '')
    .replace(/\s*\([^)]*\)/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .toLowerCase();
}

const ref = (view: string, node: string): string => `${view}/${node}`;

/** El padre jerárquico de cada caja dentro de la vista (quien está arriba de la línea). */
function parents(view: ChartView): Map<string, string> {
  const map = new Map<string, string>();
  for (const edge of view.edges) {
    if (edge.kind === 'hierarchical' && !map.has(edge.target)) map.set(edge.target, edge.source);
  }
  return map;
}

/** Sube por las líneas jerárquicas hasta la primera caja del tipo pedido. */
function ancestor(
  view: ChartView,
  up: ReadonlyMap<string, string>,
  start: string,
  kind: OrgChartNode['kind'],
): OrgChartNode | null {
  const byKey = new Map(view.nodes.map((node) => [node.key, node]));
  const seen = new Set<string>();
  for (let key = up.get(start); key !== undefined && !seen.has(key); key = up.get(key)) {
    seen.add(key);
    const node = byKey.get(key);
    if (node?.kind === kind) return node;
  }
  return null;
}

function generalPlan(general: ChartView) {
  const positions: PlannedPosition[] = [];
  const links: PlannedLink[] = [];
  const units: PlannedUnit[] = [];
  const up = parents(general);
  const head = general.nodes.find(
    (n) => n.kind === 'position' && ancestor(general, up, n.key, 'position') === null,
  );
  const headRef = head === undefined ? null : ref(general.key, head.key);
  for (const node of general.nodes) {
    if (node.kind === 'position') {
      const isHead = node === head;
      const own = ref(general.key, node.key);
      positions.push({
        ref: own,
        name: node.title,
        unitCode: DIRECTION_CODE,
        bossRef: isHead ? null : headRef,
        leader: isHead,
        leads: isHead ? DIRECTION_CODE : null,
      });
      links.push({ view: general.key, node: node.key, positionRef: own, unitCode: null });
    } else if (node.kind === 'process' && node.code !== null) {
      units.push({ code: node.code, name: node.title, kind: 'process', parentCode: null });
      links.push({ view: general.key, node: node.key, positionRef: null, unitCode: node.code });
    } else if (node.kind === 'unit' && node.code !== null) {
      const parentCode = node.code.split('-')[0] ?? null;
      units.push({ code: node.code, name: node.title, kind: 'area', parentCode });
      links.push({ view: general.key, node: node.key, positionRef: null, unitCode: node.code });
    }
  }
  return { positions, links, units, headRef };
}

function processPlan(view: ChartView, headRef: string | null) {
  const positions: PlannedPosition[] = [];
  const links: PlannedLink[] = [];
  const process = view.processCode ?? DIRECTION_CODE;
  const up = parents(view);
  for (const node of view.nodes) {
    if (node.kind === 'unit' && node.code !== null) {
      links.push({ view: view.key, node: node.key, positionRef: null, unitCode: node.code });
    }
    if (node.kind !== 'position') continue;
    const boss = ancestor(view, up, node.key, 'position');
    const unit = ancestor(view, up, node.key, 'unit');
    const own = ref(view.key, node.key);
    positions.push({
      ref: own,
      name: node.title,
      unitCode: unit?.code ?? process,
      bossRef: boss === null ? headRef : ref(view.key, boss.key),
      leader: boss === null,
      leads: boss === null ? process : null,
    });
    links.push({ view: view.key, node: node.key, positionRef: own, unitCode: null });
  }
  return { positions, links };
}

/**
 * La estructura del organigrama: los procesos y áreas de la vista general, la Dirección y su staff,
 * y los cargos de cada gerencia con su jefe. En la vista general, cada caja de gerencia enlaza su
 * proceso; el cargo del gerente queda en la vista de su gerencia.
 */
export function planStructure(views: readonly ChartView[]): StructurePlan {
  const [general, ...rest] = views;
  if (general === undefined) return { units: [], positions: [], links: [] };
  const base = generalPlan(general);
  const units: PlannedUnit[] = [
    { code: DIRECTION_CODE, name: 'Dirección General', kind: 'process', parentCode: null },
    ...base.units,
  ];
  const processes = rest.map((view) => processPlan(view, base.headRef));
  const positions = [...base.positions, ...processes.flatMap((p) => p.positions)];
  const leaders = new Map(positions.flatMap((p) => (p.leads === null ? [] : [[p.leads, p.ref]])));
  const generalLinks = base.links.map((link) =>
    link.unitCode !== null && link.positionRef === null && leaders.has(link.unitCode)
      ? { ...link, positionRef: leaders.get(link.unitCode) ?? null }
      : link,
  );
  const links = [...generalLinks, ...processes.flatMap((p) => p.links)];
  return { units, positions, links };
}
