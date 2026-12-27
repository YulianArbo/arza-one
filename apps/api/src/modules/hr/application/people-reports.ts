import { Inject, Injectable } from '@nestjs/common';
import type { ReportKey, ReportPeriod, ReportRange } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { monthText, rangeText, reportFile, type ReportTable } from '../../core/index.js';
import { reportFormat } from '../../doc/index.js';
import { laborContractsTable, payrollTable, staffTable } from './people-report-tables.js';

// Reportes de Talento Humano en Excel (B52, etapa 6). Ninguno lleva salarios ni datos de salud.

export interface ReportCaller {
  readonly principal: Principal;
  readonly meta: RequestMeta;
}

@Injectable()
export class PeopleReports {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async staff(caller: ReportCaller): Promise<ExcelFile> {
    return this.file(caller, 'staff', 'personal activo a la fecha', staffTable);
  }

  async laborContracts(caller: ReportCaller, range: ReportRange): Promise<ExcelFile> {
    return this.file(caller, 'labor_contracts', `inicio ${rangeText(range)}`, (tx) =>
      laborContractsTable(tx, range),
    );
  }

  async payroll(caller: ReportCaller, { period }: ReportPeriod): Promise<ExcelFile> {
    return this.file(caller, 'payroll', monthText(period), (tx) => payrollTable(tx, period));
  }

  private async file(
    caller: ReportCaller,
    key: ReportKey,
    filters: string,
    build: (tx: TenantTransaction) => Promise<ReportTable>,
  ): Promise<ExcelFile> {
    const at = this.clock.now();
    return this.database.withTenant(caller.principal, async (tx) =>
      reportFile(
        tx,
        { ...caller, at },
        { key, filters, table: await build(tx), format: await reportFormat(tx, key) },
      ),
    );
  }
}
