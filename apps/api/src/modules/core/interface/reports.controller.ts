import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  type StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { reportDownloadsResponseSchema, reportKeyParamsSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import {
  RequirePermission,
  RequireRecordAccess,
} from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiExcelFile, excelResponse } from '../../../platform/http/excel-file.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { AccessReviewReport } from '../application/access-review-report.js';
import { ReportDownloadsUseCase } from '../application/report-downloads.js';

class ReportKeyParams extends createZodDto(reportKeyParamsSchema) {}
class ReportDownloadsResponse extends createZodDto(reportDownloadsResponseSchema) {}

/** Historial de descargas de los reportes. Cada reporte lo entrega su propio módulo. */
@ApiTags('Reportes')
@Controller('v1/reports')
@ApiPermissionErrors()
export class ReportsController {
  constructor(@Inject(ReportDownloadsUseCase) private readonly downloads: ReportDownloadsUseCase) {}

  @RequireRecordAccess()
  @Get(':key/downloads')
  @ApiOperation({
    summary: 'Quién ha descargado un reporte, cuándo y cuántas veces',
    description: 'Exige el mismo permiso con que se descarga ese reporte.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: ReportDownloadsResponse, description: 'Historial' })
  async history(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param() params: ReportKeyParams,
  ): Promise<ReportDownloadsResponse> {
    return this.downloads.history(principal, ability, params.key);
  }
}

/** La revisión de accesos de Identidad, en Excel. */
@ApiTags('Roles y permisos')
@Controller('v1/access-review')
@ApiPermissionErrors()
export class AccessReviewReportController {
  constructor(@Inject(AccessReviewReport) private readonly report: AccessReviewReport) {}

  @RequirePermission('iam.access_review.read')
  @Post('export')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Descargar el informe de revisión de accesos en Excel',
    description: 'El mismo informe de la pantalla. La descarga queda en la auditoría.',
  })
  @ApiExcelFile()
  async file(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<StreamableFile> {
    return excelResponse(await this.report.file(principal, meta));
  }
}
