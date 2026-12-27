import { Body, Controller, Inject, type StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { reportPeriodSchema, reportRangeSchema, reportYearSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { excelResponse, ReportRoute } from '../../../platform/http/excel-file.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { FinanceReports } from '../application/finance-reports.js';

class RangeBody extends createZodDto(reportRangeSchema) {}
class PeriodBody extends createZodDto(reportPeriodSchema) {}
class YearBody extends createZodDto(reportYearSchema) {}

/** Reportes de Finanzas en Excel (B52, etapa 6). */
@ApiTags('Reportes')
@Controller('v1/reports')
@ApiPermissionErrors()
export class FinanceReportsController {
  constructor(@Inject(FinanceReports) private readonly reports: FinanceReports) {}

  @ReportRoute('income')
  async income(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: RangeBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.income({ principal, meta }, body));
  }

  @ReportRoute('expenses')
  async expenses(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: RangeBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.expenses({ principal, meta }, body));
  }

  @ReportRoute('petty_cash')
  async pettyCash(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: RangeBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.pettyCash({ principal, meta }, body));
  }

  @ReportRoute('costs')
  async costs(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: YearBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.costs({ principal, meta }, body));
  }

  @ReportRoute('budget')
  async budget(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: YearBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.budget({ principal, meta }, body));
  }

  @ReportRoute('reconciliations')
  async reconciliations(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: YearBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.reconciliations({ principal, meta }, body));
  }

  @ReportRoute('accounting')
  async accounting(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: PeriodBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.accounting({ principal, meta }, body));
  }
}
