import { Inject, Injectable } from '@nestjs/common';
import {
  orgChartEdgeSchema,
  orgChartNodeSchema,
  type CreateOrgChartRequest,
  type OrgChart as OrgChartView,
  type OrgChartEdge,
  type OrgChartListResponse,
  type OrgChartNode,
  type SaveOrgChartRequest,
} from '@arza/contracts';
import { z } from 'zod';

import type { OrgChart, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { activeOccupants } from '../../iam/index.js';
import { auditCore, type CoreActor } from './core-audit.js';
import { codeTaken, orgChartLinkInvalid, recordNotFound } from './core-messages.js';
import type { Versioned } from './records.js';

// Organigrama como diagrama (B49, E4): vistas con cajas y líneas, guardadas enteras con su
// versión. Cada caja puede enlazarse a un cargo o a un proceso o área de la empresa; al guardar se
// revisa que existan. Las personas de cada cargo se muestran al momento, nunca se guardan.

const nodesSchema = z.array(orgChartNodeSchema);
const edgesSchema = z.array(orgChartEdgeSchema);

export interface OrgChartContent {
  readonly title: string;
  readonly nodes: readonly OrgChartNode[];
  readonly edges: readonly OrgChartEdge[];
}

function summary(chart: OrgChart) {
  return {
    id: chart.id,
    key: chart.key,
    title: chart.title,
    sort_order: chart.sortOrder,
    version: chart.version,
  };
}

async function findChart(tx: TenantTransaction, id: string): Promise<OrgChart> {
  const chart = await tx.orgChart.findFirst({ where: { id, deletedAt: null } });
  if (chart === null) throw recordNotFound('La vista del organigrama');
  return chart;
}

/** Los cargos y las áreas enlazados existen en la empresa (la seguridad por fila lo limita). */
export async function assertLinks(
  tx: TenantTransaction,
  nodes: readonly OrgChartNode[],
): Promise<void> {
  const positions = [
    ...new Set(nodes.flatMap((n) => (n.position_id === null ? [] : [n.position_id]))),
  ];
  const units = [...new Set(nodes.flatMap((n) => (n.org_unit_id === null ? [] : [n.org_unit_id])))];
  const [foundPositions, foundUnits] = await Promise.all([
    tx.position.count({ where: { id: { in: positions }, deletedAt: null } }),
    tx.orgUnit.count({ where: { id: { in: units }, deletedAt: null } }),
  ]);
  if (foundPositions !== positions.length || foundUnits !== units.length) {
    throw orgChartLinkInvalid();
  }
}

/** Qué cambió, para la auditoría: cuántas cajas y líneas, y cuáles entraron o salieron. */
export function contentChanges(before: OrgChart, after: OrgChartContent): Prisma.InputJsonObject {
  const old = new Set(nodesSchema.parse(before.nodes).map((node) => node.key));
  const now = new Set(after.nodes.map((node) => node.key));
  return {
    title: before.title === after.title ? after.title : { from: before.title, to: after.title },
    nodes: after.nodes.length,
    edges: after.edges.length,
    added: [...now].filter((key) => !old.has(key)).slice(0, 50),
    removed: [...old].filter((key) => !now.has(key)).slice(0, 50),
  };
}

@Injectable()
export class OrgChartsUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<OrgChartListResponse> {
    const charts = await this.database.withTenant(principal, (tx) =>
      tx.orgChart.findMany({
        where: { deletedAt: null },
        orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
      }),
    );
    return { data: charts.map(summary) };
  }

  async get(principal: Principal, id: string, canEdit: boolean): Promise<OrgChartView> {
    return this.database.withTenant(principal, async (tx) => {
      const chart = await findChart(tx, id);
      const nodes = nodesSchema.parse(chart.nodes);
      const linked = nodes.flatMap((node) => (node.position_id === null ? [] : [node.position_id]));
      const occupants = await activeOccupants(tx, linked);
      return {
        ...summary(chart),
        nodes,
        edges: edgesSchema.parse(chart.edges),
        occupants: Object.fromEntries(occupants),
        can_edit: canEdit,
      };
    });
  }

  async create(
    principal: Principal,
    input: CreateOrgChartRequest,
    meta: RequestMeta,
  ): Promise<string> {
    const actor: CoreActor = { context: principal, meta, at: this.clock.now() };
    return this.database.withTenant(principal, async (tx) => {
      if ((await tx.orgChart.count({ where: { key: input.key } })) > 0) throw codeTaken();
      const last = await tx.orgChart.aggregate({ _max: { sortOrder: true } });
      const chart = await tx.orgChart.create({
        data: {
          tenantId: principal.tenantId,
          key: input.key,
          title: input.title,
          sortOrder: (last._max.sortOrder ?? 0) + 1,
        },
      });
      await auditCore(tx, actor, {
        action: 'core.org_chart.create',
        entityType: 'org_chart',
        entityId: chart.id,
        changes: { key: chart.key, title: chart.title },
      });
      return chart.id;
    });
  }

  /** Guarda la vista entera; con otra versión responde conflicto (otra persona la cambió). */
  async save(
    principal: Principal,
    target: Versioned,
    input: SaveOrgChartRequest,
    meta: RequestMeta,
  ): Promise<void> {
    const actor: CoreActor = { context: principal, meta, at: this.clock.now() };
    await this.database.withTenant(principal, async (tx) => {
      const before = await findChart(tx, target.id);
      await assertLinks(tx, input.nodes);
      const { count } = await tx.orgChart.updateMany({
        where: { id: before.id, version: target.version, deletedAt: null },
        data: { title: input.title, nodes: input.nodes, edges: input.edges },
      });
      if (count === 0) throw versionConflict();
      await auditCore(tx, actor, {
        action: 'core.org_chart.update',
        entityType: 'org_chart',
        entityId: before.id,
        changes: contentChanges(before, input),
      });
    });
  }
}
