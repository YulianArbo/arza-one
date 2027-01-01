import { Inject, Injectable } from '@nestjs/common';
import {
  BREAK_AVOID_CATALOG,
  type BreakAdjustment,
  type OwnBreakAdjustment,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { catalogLabels, isActiveCatalogCode } from '../../core/index.js';
import { activeEmployeeForSst, activeEmployeesForSst } from '../../hr/index.js';
import { requirePublishedMaterial } from './break-views.js';
import { ownEmployeeId } from './my-breaks.js';
import {
  auditSst,
  cipherContext,
  emitSst,
  lockKey,
  sstInvalid,
  sstNotFound,
  type SstActor,
  type Target,
} from './sst-support.js';

// «Pedir otra rutina» (B53): la persona escoge de una lista lo que prefiere evitar, sin motivo ni
// texto libre. Puede insinuar una condición de salud o una creencia: va cifrado, solo lo ven ella y
// SST, cada consulta de SST queda registrada y la auditoría nunca dice qué escogió. Retirar el
// pedido borra lo escogido.

const TABLE = 'sst_break_adjustments';
type Row = Prisma.SstBreakAdjustmentGetPayload<{ include: { material: true } }>;

@Injectable()
export class BreakAdjustments {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
  ) {}

  async mine(principal: Principal): Promise<OwnBreakAdjustment> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await current(tx, await ownEmployeeId(tx, principal.userId));
      if (row === null) return null;
      return {
        avoid: this.avoidOf(row),
        routine: routineOf(row),
        attended: row.assignedAt !== null,
      };
    });
  }

  /** Pide el ajuste o cambia el que ya pidió. La rutina que tenía sigue mientras SST lo revisa. */
  async request(principal: Principal, meta: RequestMeta, avoid: readonly string[]): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    const chosen = [...new Set(avoid)].sort();
    await this.database.withTenant(principal, async (tx) => {
      for (const code of chosen) {
        if (await isActiveCatalogCode(tx, BREAK_AVOID_CATALOG, code)) continue;
        throw sstInvalid('Una de las opciones ya no está disponible. Recargue la página.');
      }
      const employeeId = await ownEmployeeId(tx, actor.userId);
      await lockKey(tx, `sst.break_adjustment:${actor.tenantId}:${employeeId}`);
      const id = (await current(tx, employeeId))?.id ?? uuidv7();
      const data = {
        avoidEncrypted: this.cipher.encrypt(JSON.stringify(chosen), contextOf(actor.tenantId, id)),
        requestedAt: actor.at,
        assignedAt: null,
      };
      await tx.sstBreakAdjustment.upsert({
        where: { id },
        create: { id, tenantId: actor.tenantId, employeeId, ...data },
        update: data,
      });
      await auditAdjustment(tx, actor, id, 'request');
    });
  }

  /** Retira el pedido y borra lo que había escogido. */
  async withdraw(principal: Principal, meta: RequestMeta): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await current(tx, await ownEmployeeId(tx, actor.userId));
      if (row === null) throw sstNotFound('No tiene un ajuste pedido.');
      await tx.sstBreakAdjustment.update({
        where: { id: row.id },
        data: { avoidEncrypted: null, deletedAt: actor.at },
      });
      await auditAdjustment(tx, actor, row.id, 'withdraw');
    });
  }

  /** Los pedidos de los colaboradores activos, primero los que faltan por atender. */
  async list(principal: Principal, meta: RequestMeta): Promise<BreakAdjustment[]> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const names = new Map((await activeEmployeesForSst(tx)).map((e) => [e.id, e.name]));
      const rows = await tx.sstBreakAdjustment.findMany({
        where: { deletedAt: null, employeeId: { in: [...names.keys()] } },
        include: { material: true },
        orderBy: { requestedAt: 'desc' },
      });
      const labels = await catalogLabels(tx, BREAK_AVOID_CATALOG);
      await auditSst(tx, actor, {
        action: 'sst.break_adjustment.read',
        entityType: 'sst_break_adjustment',
        entityId: actor.userId,
        changes: { adjustments: rows.map(({ id }) => id) },
      });
      return rows
        .map((row) => ({
          id: row.id,
          employee: { id: row.employeeId, name: names.get(row.employeeId) ?? 'Colaborador' },
          requested_at: row.requestedAt.toISOString(),
          avoid: this.avoidOf(row).map((code) => ({ code, label: labels.get(code) ?? code })),
          routine: routineOf(row),
          attended: row.assignedAt !== null,
          version: row.version,
        }))
        .sort((a, b) => Number(a.attended) - Number(b.attended));
    });
  }

  async assign(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    materialId: string,
  ): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const where = { id: target.id, deletedAt: null };
      const row = await tx.sstBreakAdjustment.findFirst({ where });
      if (row === null) throw sstNotFound('El ajuste no existe o la persona lo retiró.');
      await requirePublishedMaterial(tx, materialId);
      const updated = await tx.sstBreakAdjustment.updateMany({
        where: { ...where, version: target.version },
        data: { materialId, assignedAt: actor.at },
      });
      if (updated.count !== 1) throw versionConflict();
      await auditAdjustment(tx, actor, target.id, 'assign');
      const userId = (await activeEmployeeForSst(tx, row.employeeId))?.userId ?? null;
      if (userId === null) return;
      await emitSst(tx, actor, 'sst.break.assigned', { recipients: [userId] });
    });
  }

  private avoidOf(row: Row): string[] {
    if (row.avoidEncrypted === null) return [];
    const text = this.cipher.decrypt(row.avoidEncrypted, contextOf(row.tenantId, row.id));
    return JSON.parse(text) as string[];
  }
}

function contextOf(tenantId: string, id: string): string {
  return cipherContext(TABLE, tenantId, id, 'avoid');
}

function routineOf(row: Row): { id: string; name: string } | null {
  return row.material === null ? null : { id: row.material.id, name: row.material.title };
}

async function current(tx: TenantTransaction, employeeId: string): Promise<Row | null> {
  return tx.sstBreakAdjustment.findFirst({
    where: { employeeId, deletedAt: null },
    include: { material: true },
  });
}

/** La auditoría dice que hubo un cambio, nunca qué se escogió ni qué rutina quedó. */
async function auditAdjustment(
  tx: TenantTransaction,
  actor: SstActor,
  id: string,
  action: 'request' | 'withdraw' | 'assign',
): Promise<void> {
  await auditSst(tx, actor, {
    action: `sst.break_adjustment.${action}`,
    entityType: 'sst_break_adjustment',
    entityId: id,
    changes: {},
  });
}
