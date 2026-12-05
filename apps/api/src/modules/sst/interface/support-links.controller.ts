import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { downloadLinkResponseSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { SstSupportLinks } from '../application/support-links.js';

class SstLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

/** Enlaces de cinco minutos a los soportes de cada registro; pedirlos queda en la auditoría. */
@ApiTags('SST')
@Controller('v1/sst')
@ApiPermissionErrors()
export class SstSupportLinksController {
  constructor(@Inject(SstSupportLinks) private readonly supports: SstSupportLinks) {}

  @Post('work-plan/:id/evidence/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.read')
  @ApiOperation({ summary: 'Abrir la evidencia de una actividad del plan' })
  @ZodResponse({ status: HttpStatus.OK, type: SstLinkResponse, description: 'Enlace temporal' })
  async workPlanEvidence(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<SstLinkResponse> {
    return this.supports.workPlanEvidence(principal, meta, id);
  }

  @Post('standards-assessments/:year/standards/:code/evidence/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.read')
  @ApiOperation({ summary: 'Abrir la evidencia de un estándar' })
  @ZodResponse({ status: HttpStatus.OK, type: SstLinkResponse, description: 'Enlace temporal' })
  async standardEvidence(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('year', ParseIntPipe) year: number,
    @Param('code') standard: string,
  ): Promise<SstLinkResponse> {
    return this.supports.standardEvidence(principal, meta, year, standard);
  }

  @Post('unsafe-reports/:id/photo/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.read')
  @ApiOperation({ summary: 'Abrir la foto de un acto o condición insegura' })
  @ZodResponse({ status: HttpStatus.OK, type: SstLinkResponse, description: 'Enlace temporal' })
  async unsafeReportPhoto(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<SstLinkResponse> {
    return this.supports.unsafeReportPhoto(principal, meta, id);
  }

  @Post('incidents/:id/photo/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.incident.investigate')
  @ApiOperation({ summary: 'Abrir la foto de un incidente (solo quien investiga)' })
  @ZodResponse({ status: HttpStatus.OK, type: SstLinkResponse, description: 'Enlace temporal' })
  async incidentPhoto(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<SstLinkResponse> {
    return this.supports.incidentPhoto(principal, meta, id);
  }
}
