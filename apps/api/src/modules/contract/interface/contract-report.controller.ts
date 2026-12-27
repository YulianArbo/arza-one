import { Body, Controller, Inject, type StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { reportRangeSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { excelResponse, ReportRoute } from '../../../platform/http/excel-file.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { ContractReport } from '../application/contract-report.js';

class RangeBody extends createZodDto(reportRangeSchema) {}

/** Reporte de contratos en Excel (B52, etapa 6). */
@ApiTags('Reportes')
@Controller('v1/reports')
@ApiPermissionErrors()
export class ContractReportController {
  constructor(@Inject(ContractReport) private readonly report: ContractReport) {}

  @ReportRoute('contracts')
  async file(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Body() body: RangeBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.report.file({ principal, ability, meta }, body));
  }
}
