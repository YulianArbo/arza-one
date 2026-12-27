import { Body, Controller, Inject, type StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { reportPeriodSchema, reportRangeSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { excelResponse, ReportRoute } from '../../../platform/http/excel-file.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { PeopleReports } from '../application/people-reports.js';

class RangeBody extends createZodDto(reportRangeSchema) {}
class PeriodBody extends createZodDto(reportPeriodSchema) {}

/** Reportes de Talento Humano en Excel (B52, etapa 6). */
@ApiTags('Reportes')
@Controller('v1/reports')
@ApiPermissionErrors()
export class PeopleReportsController {
  constructor(@Inject(PeopleReports) private readonly reports: PeopleReports) {}

  @ReportRoute('staff')
  async staff(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.staff({ principal, meta }));
  }

  @ReportRoute('labor_contracts')
  async laborContracts(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: RangeBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.laborContracts({ principal, meta }, body));
  }

  @ReportRoute('payroll')
  async payroll(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: PeriodBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.payroll({ principal, meta }, body));
  }
}
