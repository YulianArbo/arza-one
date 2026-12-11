import { Inject, Injectable } from '@nestjs/common';
import {
  PPE_CATALOG,
  type AddPositionPpe,
  type PositionPpe,
  type PpeStatus,
  type UpdatePositionPpe,
} from '@arza/contracts';

import type { SstPositionPpe } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  bogotaToday,
  catalogLabels,
  isActiveCatalogCode,
  positionsById,
} from '../../core/index.js';
import { activeEmployeeForSst } from '../../hr/index.js';
import { ppeStatusFor } from './ppe-status.js';
import {
  auditSst,
  lockKey,
  sstConflict,
  sstInvalid,
  sstNotFound,
  type SstActor,
  type Target,
} from './sst-support.js';

// EPP por cargo (B51, E7, decisión 59): SST define qué elementos del catálogo necesita cada cargo,
// cuántos y cada cuántos meses se renuevan. De ahí sale qué le falta a cada colaborador.

async function views(
  tx: TenantTransaction,
  rows: readonly SstPositionPpe[],
): Promise<PositionPpe[]> {
  const labels = await catalogLabels(tx, PPE_CATALOG);
  const positions = await positionsById(
    tx,
    rows.map(({ positionId }) => positionId),
  );
  return rows.map((row) => ({
    id: row.id,
    position: { id: row.positionId, name: positions.get(row.positionId)?.name ?? 'Cargo' },
    item: row.item,
    item_label: labels.get(row.item) ?? row.item,
    quantity: row.quantity,
    renewal_months: row.renewalMonths,
    version: row.version,
  }));
}

function auditOf(row: Pick<SstPositionPpe, 'quantity' | 'renewalMonths'>) {
  return { quantity: row.quantity, renewal_months: row.renewalMonths };
}

async function assertNew(tx: TenantTransaction, input: AddPositionPpe): Promise<void> {
  const position = (await positionsById(tx, [input.position_id])).get(input.position_id);
  if (position?.isActive !== true) throw sstInvalid('Elija un cargo activo del organigrama.');
  if (!(await isActiveCatalogCode(tx, PPE_CATALOG, input.item))) {
    throw sstInvalid('El elemento no está en el catálogo de elementos de protección.');
  }
  const taken = await tx.sstPositionPpe.count({
    where: { positionId: input.position_id, item: input.item, deletedAt: null },
  });
  if (taken > 0)
    throw sstConflict('El cargo ya tiene ese elemento; cambie su cantidad o renovación.');
}

@Injectable()
export class PositionPpeRequirements {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<PositionPpe[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.sstPositionPpe.findMany({
        where: { deletedAt: null },
        orderBy: [{ positionId: 'asc' }, { item: 'asc' }],
        take: 1000,
      });
      return views(tx, rows);
    });
  }

  async add(principal: Principal, meta: RequestMeta, input: AddPositionPpe): Promise<string> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `sst.position_ppe:${actor.tenantId}:${input.position_id}`);
      await assertNew(tx, input);
      const row = await tx.sstPositionPpe.create({
        data: {
          tenantId: actor.tenantId,
          positionId: input.position_id,
          item: input.item,
          quantity: input.quantity,
          renewalMonths: input.renewal_months,
        },
      });
      await auditSst(tx, actor, {
        action: 'sst.position_ppe.create',
        entityType: 'sst_position_ppe',
        entityId: row.id,
        changes: { position_id: row.positionId, item: row.item, ...auditOf(row) },
      });
      return row.id;
    });
  }

  async update(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    input: UpdatePositionPpe,
  ): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target.id);
      const data = { quantity: input.quantity, renewalMonths: input.renewal_months };
      const updated = await tx.sstPositionPpe.updateMany({
        where: { id: row.id, version: target.version, deletedAt: null },
        data,
      });
      if (updated.count !== 1) throw versionConflict();
      await auditSst(tx, actor, {
        action: 'sst.position_ppe.update',
        entityType: 'sst_position_ppe',
        entityId: row.id,
        changes: changesBetween(auditOf(row), auditOf(data)),
      });
    });
  }

  async remove(principal: Principal, meta: RequestMeta, target: Target): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target.id);
      const updated = await tx.sstPositionPpe.updateMany({
        where: { id: row.id, version: target.version, deletedAt: null },
        data: { deletedAt: actor.at },
      });
      if (updated.count !== 1) throw versionConflict();
      await auditSst(tx, actor, {
        action: 'sst.position_ppe.remove',
        entityType: 'sst_position_ppe',
        entityId: row.id,
        changes: { position_id: row.positionId, item: row.item },
      });
    });
  }

  /** Qué elementos le faltan o tocan renovar a un colaborador activo. */
  async statusOf(principal: Principal, employeeId: string): Promise<PpeStatus[]> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await activeEmployeeForSst(tx, employeeId);
      if (employee === null) throw sstNotFound('El colaborador no existe o no está activo.');
      return ppeStatusFor(tx, employeeId, bogotaToday(this.clock.now()));
    });
  }

  private async current(tx: TenantTransaction, id: string): Promise<SstPositionPpe> {
    const row = await tx.sstPositionPpe.findFirst({ where: { id, deletedAt: null } });
    if (row === null) throw sstNotFound('El elemento del cargo no existe.');
    return row;
  }
}
