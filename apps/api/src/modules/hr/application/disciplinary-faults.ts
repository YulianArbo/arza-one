import { Inject, Injectable } from '@nestjs/common';
import {
  disciplinaryFaultSchema,
  type CreateDisciplinaryFault,
  type DisciplinaryFault,
  type UpdateDisciplinaryFault,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { HrDisciplinaryFault } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { auditHr, hrConflict, hrNotFound, lockKey, type HrActor } from './hr-support.js';

// Faltas del Reglamento Interno de Trabajo (B51, E6.1, decisión 51). Talento humano las copia del
// reglamento vigente con su gravedad y las sanciones que prevé. Una falta usada en un proceso no
// se borra: se desactiva, y los procesos conservan el texto con que se imputó.

function faultView(row: HrDisciplinaryFault): DisciplinaryFault {
  return disciplinaryFaultSchema.parse({
    id: row.id,
    article: row.article,
    description: row.description,
    severity: row.severity,
    sanctions: row.sanctions,
    active: row.active,
    version: row.version,
  });
}

async function assertFreeArticle(tx: TenantTransaction, article: string, except?: string) {
  const taken = await tx.hrDisciplinaryFault.count({
    where: {
      article: { equals: article, mode: 'insensitive' },
      deletedAt: null,
      ...(except === undefined ? {} : { id: { not: except } }),
    },
  });
  if (taken > 0) throw hrConflict('Ese artículo del reglamento ya está registrado.');
}

@Injectable()
export class DisciplinaryFaults {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<DisciplinaryFault[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrDisciplinaryFault.findMany({
        where: { deletedAt: null },
        orderBy: [{ active: 'desc' }, { article: 'asc' }],
        take: 300,
      });
      return rows.map(faultView);
    });
  }

  async create(
    principal: Principal,
    meta: RequestMeta,
    input: CreateDisciplinaryFault,
  ): Promise<string> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `hr.disciplinary.fault:${actor.tenantId}`);
      await assertFreeArticle(tx, input.article);
      const row = await tx.hrDisciplinaryFault.create({
        data: { id: uuidv7(), tenantId: actor.tenantId, ...input },
      });
      await auditHr(tx, actor, {
        action: 'hr.disciplinary.fault_create',
        entityType: 'hr_disciplinary_fault',
        entityId: row.id,
        changes: { article: row.article, severity: row.severity, sanctions: row.sanctions },
      });
      return row.id;
    });
  }

  async update(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly version: number },
    input: UpdateDisciplinaryFault,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `hr.disciplinary.fault:${actor.tenantId}`);
      const row = await tx.hrDisciplinaryFault.findFirst({
        where: { id: target.id, deletedAt: null },
      });
      if (row === null) throw hrNotFound('La falta no existe.');
      await assertFreeArticle(tx, input.article, row.id);
      const updated = await tx.hrDisciplinaryFault.updateMany({
        where: { id: row.id, version: target.version },
        data: input,
      });
      if (updated.count !== 1) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.disciplinary.fault_update',
        entityType: 'hr_disciplinary_fault',
        entityId: row.id,
        changes: { article: input.article, active: input.active, sanctions: input.sanctions },
      });
    });
  }
}
