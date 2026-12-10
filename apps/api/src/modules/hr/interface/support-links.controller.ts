import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  disciplinaryDocumentSchema,
  downloadLinkResponseSchema,
  type DisciplinaryDocument,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { HrSupportLinks } from '../application/support-links.js';

class HrLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

/** Enlaces de cinco minutos a los soportes de cada registro; pedirlos queda en la auditoría. */
@ApiTags('Talento Humano')
@Controller('v1/hr')
@ApiPermissionErrors()
export class HrSupportLinksController {
  constructor(@Inject(HrSupportLinks) private readonly supports: HrSupportLinks) {}

  @Post('candidates/:id/resume/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.candidate.manage')
  @ApiOperation({ summary: 'Abrir la hoja de vida de un candidato' })
  @ZodResponse({ status: HttpStatus.OK, type: HrLinkResponse, description: 'Enlace temporal' })
  async candidateResume(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrLinkResponse> {
    return this.supports.candidateResume(principal, meta, id);
  }

  @Post('leave-requests/:id/support/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.leave.approve')
  @ApiOperation({ summary: 'Abrir el soporte de una ausencia' })
  @ZodResponse({ status: HttpStatus.OK, type: HrLinkResponse, description: 'Enlace temporal' })
  async leaveSupport(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrLinkResponse> {
    return this.supports.leaveSupport(principal, meta, id);
  }

  @Post('trainings/:id/evidence/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.training.manage')
  @ApiOperation({ summary: 'Abrir la evidencia de una formación' })
  @ZodResponse({ status: HttpStatus.OK, type: HrLinkResponse, description: 'Enlace temporal' })
  async trainingEvidence(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrLinkResponse> {
    return this.supports.trainingEvidence(principal, meta, id);
  }

  @Post('disciplinary-cases/:id/documents/:document/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.disciplinary.manage')
  @ApiOperation({ summary: 'Abrir un documento del proceso disciplinario' })
  @ZodResponse({ status: HttpStatus.OK, type: HrLinkResponse, description: 'Enlace temporal' })
  async disciplinaryDocument(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('document', new ParseEnumPipe(disciplinaryDocumentSchema.enum))
    document: DisciplinaryDocument,
  ): Promise<HrLinkResponse> {
    return this.supports.disciplinaryDocument(principal, meta, { id, document });
  }

  @Post('disciplinary-cases/:id/evidence/:evidenceId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.disciplinary.manage')
  @ApiOperation({ summary: 'Abrir una prueba del proceso disciplinario' })
  @ZodResponse({ status: HttpStatus.OK, type: HrLinkResponse, description: 'Enlace temporal' })
  async disciplinaryEvidence(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('evidenceId', UUID) evidenceId: string,
  ): Promise<HrLinkResponse> {
    return this.supports.disciplinaryEvidence(principal, meta, { id, evidenceId });
  }
}
