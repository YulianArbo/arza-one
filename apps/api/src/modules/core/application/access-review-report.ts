import { Inject, Injectable } from '@nestjs/common';
import type { AccessReviewResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { exportedAccessReview } from '../../iam/index.js';
import { reportFile, type ReportTable } from './report-files.js';

const KINDS = { internal: 'Interno', portal: 'Portal del cliente' } as const;
const STATUSES = {
  invited: 'Invitado',
  active: 'Activo',
  locked: 'Bloqueado',
  inactive: 'Inactivo',
} as const;

function table(report: AccessReviewResponse): ReportTable {
  return {
    columns: [
      { header: 'Nombre' },
      { header: 'Correo' },
      { header: 'Tipo' },
      { header: 'Estado' },
      { header: 'Roles vigentes' },
      { header: 'Segundo factor' },
      { header: 'Último ingreso', kind: 'datetime' },
      { header: `Sin uso en ${String(report.unused_days)} días` },
    ],
    rows: report.users.map((user) => [
      user.display_name,
      user.email,
      KINDS[user.kind],
      STATUSES[user.status],
      user.roles.map((role) => role.name).join(', ') || 'Sin roles',
      user.second_factor ? 'Sí' : 'No',
      user.last_login_at,
      user.unused ? 'Sí' : 'No',
    ]),
  };
}

/**
 * Revisión de accesos en Excel (B52, etapa 6). El informe es de Identidad; el archivo se arma aquí
 * porque Identidad no puede depender del núcleo, que ya depende de ella.
 */
@Injectable()
export class AccessReviewReport {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async file(principal: Principal, meta: RequestMeta): Promise<ExcelFile> {
    const at = this.clock.now();
    return this.database.withTenant(principal, async (tx) => {
      const report = await exportedAccessReview(tx, { principal, meta, at });
      return reportFile(
        tx,
        { principal, meta, at },
        { key: 'access_review', filters: 'todas las cuentas', table: table(report) },
      );
    });
  }
}
