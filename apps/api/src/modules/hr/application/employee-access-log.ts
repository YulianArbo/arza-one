import { Inject, Injectable } from '@nestjs/common';
import { RECORD_VIEWS, type EmployeeAccessLog, type RecordView } from '@arza/contracts';

import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { entityHistory } from '../../audit/index.js';
import { auditHr, hrNotFound, type HrActor, type HrViewer } from './hr-support.js';

// Registro de consultas de la ficha (B52): quién abrió la ficha o una de sus pestañas, y cuándo.
// Sale de la auditoría, que nadie puede cambiar.

const VIEW_ACTION = 'hr.employee.view';
const PAGE_SIZE = 30;

/** Deja en la auditoría que alguien abrió esa parte de la ficha. */
export async function auditView(
  tx: TenantTransaction,
  actor: HrActor,
  employeeId: string,
  section: RecordView,
): Promise<void> {
  await auditHr(tx, actor, {
    action: VIEW_ACTION,
    entityType: 'hr_employee',
    entityId: employeeId,
    changes: { section },
  });
}

function sectionLabel(section: unknown): string {
  const known = Object.entries(RECORD_VIEWS).find(([key]) => key === section);
  return known?.[1] ?? RECORD_VIEWS.summary;
}

@Injectable()
export class EmployeeAccessLogs {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(
    { principal }: Pick<HrViewer, 'principal'>,
    meta: RequestMeta,
    employeeId: string,
    cursor: string | undefined,
  ): Promise<EmployeeAccessLog> {
    return this.database.withTenant(principal, async (tx) => {
      const count = await tx.hrEmployee.count({ where: { id: employeeId, deletedAt: null } });
      if (count === 0) throw hrNotFound('El colaborador no existe.');
      const page = await entityHistory(tx, [employeeId], {
        limit: PAGE_SIZE,
        cursor,
        action: VIEW_ACTION,
      });
      const actor = { ...principal, at: this.clock.now(), meta };
      if (cursor === undefined) await auditView(tx, actor, employeeId, 'access_log');
      return {
        data: page.events.map((event) => ({
          id: event.id,
          occurred_at: event.occurred_at,
          person: event.actor.display_name ?? event.actor.email ?? 'Persona no disponible',
          section: sectionLabel(event.changes['section']),
        })),
        next_cursor: page.nextCursor,
      };
    });
  }
}
