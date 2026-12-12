import type { OrgChartNode } from '@arza/contracts';

import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  comparableName,
  planStructure,
  type PlannedPosition,
  type PlannedUnit,
  type StructurePlan,
} from '../domain/org-chart-plan.js';
import type { PptxView } from '../infrastructure/pptx-org-chart.js';
import { auditCore, type CoreActor } from './core-audit.js';
import { addOrgUnit, addPosition, setUnitOwner } from './structure-load.js';

// Carga del organigrama DC-SGC-001 desde el PowerPoint (B49, E4). Primero revisa: qué procesos,
// áreas y cargos faltan y qué vistas se crearían. Con «aplicar» los crea con su auditoría y crea
// las vistas con cada caja enlazada a su cargo o área. Nunca borra ni cambia lo que ya existe: una
// vista que ya está (quizá editada) se deja como está. Repetirlo no duplica nada.

export interface OrgChartImportRequest {
  readonly tenantId: string;
  readonly userId: string;
  readonly views: readonly PptxView[];
  readonly apply: boolean;
}

export interface OrgChartImportReport {
  readonly unitsToCreate: readonly string[];
  readonly positionsToCreate: readonly string[];
  readonly positionsFound: number;
  readonly viewsToCreate: readonly string[];
  readonly viewsKept: readonly string[];
  readonly applied: boolean;
}

export interface OrgChartImportDependencies {
  readonly database: Pick<DatabaseService, 'withTenant'>;
  readonly clock: Clock;
}

interface Existing {
  readonly units: Map<string, string>;
  readonly positions: readonly {
    readonly id: string;
    readonly name: string;
    readonly orgUnitId: string;
  }[];
  readonly views: ReadonlySet<string>;
}

async function existing(tx: TenantTransaction): Promise<Existing> {
  const [units, positions, views] = await Promise.all([
    tx.orgUnit.findMany({ where: { deletedAt: null }, select: { id: true, code: true } }),
    tx.position.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, orgUnitId: true },
    }),
    tx.orgChart.findMany({ where: { deletedAt: null }, select: { key: true } }),
  ]);
  return {
    units: new Map(units.map((unit) => [unit.code, unit.id])),
    positions,
    views: new Set(views.map((view) => view.key)),
  };
}

/** El cargo que ya existe para el planeado: mismo nombre en su proceso; un líder, en cualquiera. */
function matchPosition(found: Existing, planned: PlannedPosition): string | null {
  const name = comparableName(planned.name);
  const unitId = found.units.get(planned.unitCode);
  const same = found.positions.filter((p) => comparableName(p.name) === name);
  const inUnit = same.find((p) => p.orgUnitId === unitId);
  if (inUnit !== undefined) return inUnit.id;
  return planned.leader && same.length === 1 ? (same[0]?.id ?? null) : null;
}

function review(plan: StructurePlan, found: Existing, views: readonly PptxView[]) {
  const positionsToCreate = plan.positions.filter((p) => matchPosition(found, p) === null);
  return {
    unitsToCreate: plan.units.filter((unit) => !found.units.has(unit.code)).map((u) => u.code),
    positionsToCreate: positionsToCreate.map((p) => `${p.name} (${p.unitCode})`),
    positionsFound: plan.positions.length - positionsToCreate.length,
    viewsToCreate: views.filter((v) => !found.views.has(v.key)).map((v) => v.key),
    viewsKept: views.filter((v) => found.views.has(v.key)).map((v) => v.key),
  };
}

async function createUnits(tx: TenantTransaction, actor: CoreActor, units: readonly PlannedUnit[]) {
  const found = await existing(tx);
  for (const unit of units) {
    if (found.units.has(unit.code)) continue;
    const parentId = unit.parentCode === null ? null : (found.units.get(unit.parentCode) ?? null);
    const id = await addOrgUnit(tx, actor, { ...unit, parentId });
    found.units.set(unit.code, id);
  }
}

/** Crea los cargos que faltan en orden (cada jefe antes que su equipo) y devuelve ref → id. */
async function createPositions(tx: TenantTransaction, actor: CoreActor, plan: StructurePlan) {
  const found = await existing(tx);
  const ids = new Map<string, string>();
  const created = new Set<string>();
  for (const planned of plan.positions) {
    const match = matchPosition(found, planned);
    if (match !== null) {
      ids.set(planned.ref, match);
      continue;
    }
    const orgUnitId = found.units.get(planned.unitCode);
    if (orgUnitId === undefined) continue;
    const reportsToId = planned.bossRef === null ? null : (ids.get(planned.bossRef) ?? null);
    const id = await addPosition(tx, actor, { name: planned.name, orgUnitId, reportsToId });
    ids.set(planned.ref, id);
    created.add(planned.ref);
  }
  for (const planned of plan.positions) {
    const unitId = planned.leads === null ? undefined : found.units.get(planned.leads);
    const positionId = ids.get(planned.ref);
    if (created.has(planned.ref) && unitId !== undefined && positionId !== undefined) {
      const unit = await tx.orgUnit.findFirst({ where: { id: unitId, ownerPositionId: null } });
      if (unit !== null) await setUnitOwner(tx, actor, { unitId, positionId });
    }
  }
  return ids;
}

function linked(
  view: PptxView,
  plan: StructurePlan,
  ids: ReadonlyMap<string, string>,
  units: ReadonlyMap<string, string>,
): OrgChartNode[] {
  return view.nodes.map((node) => {
    const link = plan.links.find((l) => l.view === view.key && l.node === node.key);
    if (link === undefined) return node;
    return {
      ...node,
      position_id: link.positionRef === null ? null : (ids.get(link.positionRef) ?? null),
      org_unit_id: link.unitCode === null ? null : (units.get(link.unitCode) ?? null),
    };
  });
}

async function createViews(
  tx: TenantTransaction,
  actor: CoreActor,
  input: {
    readonly views: readonly PptxView[];
    readonly plan: StructurePlan;
    readonly ids: ReadonlyMap<string, string>;
  },
) {
  const found = await existing(tx);
  for (const view of input.views) {
    if (found.views.has(view.key)) continue;
    const nodes = linked(view, input.plan, input.ids, found.units);
    const chart = await tx.orgChart.create({
      data: {
        tenantId: actor.context.tenantId,
        key: view.key,
        title: view.title,
        sortOrder: view.sortOrder,
        nodes,
        edges: [...view.edges],
      },
    });
    await auditCore(tx, actor, {
      action: 'core.org_chart.create',
      entityType: 'org_chart',
      entityId: chart.id,
      changes: {
        key: view.key,
        title: view.title,
        nodes: nodes.length,
        edges: view.edges.length,
        source: 'import',
      },
    });
  }
}

/** Revisa y, con apply, carga. Cada paso va en su transacción, como la carga inicial de B45. */
export async function importOrgChart(
  deps: OrgChartImportDependencies,
  request: OrgChartImportRequest,
): Promise<OrgChartImportReport> {
  const context = { tenantId: request.tenantId, userId: request.userId };
  const plan = planStructure(request.views);
  const report = review(plan, await deps.database.withTenant(context, existing), request.views);
  if (!request.apply) return { ...report, applied: false };
  const actor: CoreActor = { context, meta: null, at: deps.clock.now() };
  await deps.database.withTenant(context, (tx) => createUnits(tx, actor, plan.units));
  const ids = await deps.database.withTenant(context, (tx) => createPositions(tx, actor, plan));
  await deps.database.withTenant(context, (tx) =>
    createViews(tx, actor, { views: request.views, plan, ids }),
  );
  return { ...report, applied: true };
}
