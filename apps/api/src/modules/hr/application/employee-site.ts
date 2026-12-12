import { Inject, Injectable } from '@nestjs/common';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { sitesById } from '../../core/index.js';
import { auditHr, hrInvalid, hrNotFound } from './hr-support.js';

// Sede de trabajo del colaborador (B51, E7, decisión 58): la indica Talento Humano en la ficha. SST
// la usa para saber qué peligros de sus cargos le aplican; sin sede, le aplican los de todas.

export interface SiteChange {
  readonly employeeId: string;
  readonly version: number;
  readonly siteId: string | null;
}

@Injectable()
export class EmployeeSite {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async set(principal: Principal, change: SiteChange, meta: RequestMeta): Promise<void> {
    const at = this.clock.now();
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.hrEmployee.findFirst({
        where: { id: change.employeeId, deletedAt: null },
        select: { id: true, siteId: true, version: true },
      });
      if (row === null) throw hrNotFound('El colaborador no existe.');
      if (change.siteId !== null) {
        const site = (await sitesById(tx, [change.siteId])).get(change.siteId);
        if (site?.isActive !== true) throw hrInvalid('Elija una sede activa de la empresa.');
      }
      const { count } = await tx.hrEmployee.updateMany({
        where: { id: row.id, version: change.version, deletedAt: null },
        data: { siteId: change.siteId, updatedAt: at, updatedBy: principal.userId },
      });
      if (count === 0) throw versionConflict();
      await auditHr(
        tx,
        { tenantId: principal.tenantId, userId: principal.userId, at, meta },
        {
          action: 'hr.employee.site_update',
          entityType: 'hr_employee',
          entityId: row.id,
          changes: { site_id: { from: row.siteId, to: change.siteId } },
        },
      );
    });
  }
}
