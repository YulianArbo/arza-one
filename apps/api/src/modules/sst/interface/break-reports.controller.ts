import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  type StreamableFile,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { attachBreakEvidenceSchema, reportPeriodSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { excelResponse, ReportRoute } from '../../../platform/http/excel-file.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { BreakReports } from '../application/break-reports.js';

class SstBreakPeriodBody extends createZodDto(reportPeriodSchema) {}
class SstAttachEvidenceBody extends createZodDto(attachBreakEvidenceSchema) {}

/** Registro de asistencia a pausas activas, RE-SST-002 (B53). */
@ApiTags('Reportes')
@Controller('v1/reports')
@ApiPermissionErrors()
export class BreakReportsController {
  constructor(@Inject(BreakReports) private readonly reports: BreakReports) {}

  @ReportRoute('active_breaks')
  async month(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: SstBreakPeriodBody,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.month({ principal, meta }, body));
  }
}

/** El mismo registro, como evidencia del plan anual de trabajo (B53). */
@ApiTags('Seguridad y salud en el trabajo')
@Controller('v1/sst/breaks')
@ApiPermissionErrors()
export class BreakEvidenceController {
  constructor(@Inject(BreakReports) private readonly reports: BreakReports) {}

  @Post('actions/attach-evidence')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.break.manage')
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Versión de la actividad del plan',
  })
  @ApiOperation({
    summary: 'Usar el registro de un mes terminado como evidencia del plan anual',
    description: 'Deja hecha la actividad escogida. También pide el permiso sst.plan.manage.',
  })
  async attach(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Headers('if-match') version: string | undefined,
    @Body() input: SstAttachEvidenceBody,
  ): Promise<void> {
    await this.reports.attach({ principal, ability, meta }, versionFromIfMatch(version), input);
  }
}
