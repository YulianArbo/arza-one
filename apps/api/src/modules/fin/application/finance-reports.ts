import { Inject, Injectable } from '@nestjs/common';
import type { ReportKey, ReportPeriod, ReportRange, ReportYear } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { monthText, rangeText, reportFile, type ReportTable } from '../../core/index.js';
import { reportFormat } from '../../doc/index.js';
import { accountingTable, expensesTable, incomeTable, pettyCashTable } from './report-movements.js';
import { budgetTable, costsTable, reconciliationsTable } from './report-year-tables.js';

// Reportes de Finanzas en Excel (B52, etapa 6). No hay balance general ni estado de resultados: la
// plataforma no lleva la contabilidad por partida doble; eso sale del software contable.

export interface ReportCaller {
  readonly principal: Principal;
  readonly meta: RequestMeta;
}

type Build = (tx: TenantTransaction) => Promise<ReportTable>;

@Injectable()
export class FinanceReports {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async income(caller: ReportCaller, range: ReportRange): Promise<ExcelFile> {
    return this.file(caller, 'income', rangeText(range), (tx) => incomeTable(tx, range));
  }

  async expenses(caller: ReportCaller, range: ReportRange): Promise<ExcelFile> {
    return this.file(caller, 'expenses', rangeText(range), (tx) => expensesTable(tx, range));
  }

  async pettyCash(caller: ReportCaller, range: ReportRange): Promise<ExcelFile> {
    return this.file(caller, 'petty_cash', rangeText(range), (tx) => pettyCashTable(tx, range));
  }

  async accounting(caller: ReportCaller, { period }: ReportPeriod): Promise<ExcelFile> {
    return this.file(caller, 'accounting', monthText(period), (tx) => accountingTable(tx, period));
  }

  async costs(caller: ReportCaller, { year }: ReportYear): Promise<ExcelFile> {
    return this.file(caller, 'costs', `año ${String(year)}`, (tx) => costsTable(tx, year));
  }

  async budget(caller: ReportCaller, { year }: ReportYear): Promise<ExcelFile> {
    return this.file(caller, 'budget', `año ${String(year)}`, (tx) => budgetTable(tx, year));
  }

  async reconciliations(caller: ReportCaller, { year }: ReportYear): Promise<ExcelFile> {
    return this.file(caller, 'reconciliations', `año ${String(year)}`, (tx) =>
      reconciliationsTable(tx, year),
    );
  }

  private async file(
    caller: ReportCaller,
    key: ReportKey,
    filters: string,
    build: Build,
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
