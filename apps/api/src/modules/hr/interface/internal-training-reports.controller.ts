import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  type StreamableFile,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  downloadLinkResponseSchema,
  grantTrainingAttemptSchema,
  hrCreatedResponseSchema,
  personAttemptsResponseSchema,
  saveTrainingObservationsSchema,
  trainingReportResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiExcelFile, excelResponse } from '../../../platform/http/excel-file.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { InternalTrainingAttempts } from '../application/internal-training-attempts.js';
import { InternalTrainingCopy } from '../application/internal-training-copy.js';
import { InternalTrainingReports } from '../application/internal-training-reports.js';

class HrTrainingReportResponse extends createZodDto(trainingReportResponseSchema) {}
class HrTrainingReportLink extends createZodDto(downloadLinkResponseSchema) {}
class HrTrainingObservationsBody extends createZodDto(saveTrainingObservationsSchema) {}
class HrGrantAttemptBody extends createZodDto(grantTrainingAttemptSchema) {}
class HrPersonAttemptsResponse extends createZodDto(personAttemptsResponseSchema) {}
class HrTrainingCopied extends createZodDto(hrCreatedResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión de la capacitación' };

// Resultados de una capacitación interna (B53): intentos de cada persona, informe con su Excel y su
// PDF, y la copia para corregirla. Los ven quien la cargó y Talento humano.

@ApiTags('Talento Humano')
@Controller('v1/hr/internal-trainings')
@ApiPermissionErrors()
export class InternalTrainingReportsController {
  constructor(
    @Inject(InternalTrainingReports) private readonly reports: InternalTrainingReports,
    @Inject(InternalTrainingAttempts) private readonly attempts: InternalTrainingAttempts,
    @Inject(InternalTrainingCopy) private readonly copies: InternalTrainingCopy,
  ) {}

  @Get(':id/report')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar el informe, provisional o definitivo' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingReportResponse,
    description: 'Informe',
  })
  async report(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) id: string,
  ): Promise<HrTrainingReportResponse> {
    return this.reports.get({ principal, ability }, id);
  }

  @Post(':id/report/export')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiExcelFile()
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Descargar el informe en Excel' })
  async excel(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<StreamableFile> {
    return excelResponse(await this.reports.excel({ principal, ability }, meta, id));
  }

  @Post(':id/report/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Abrir el PDF del informe definitivo' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingReportLink,
    description: 'Enlace temporal',
  })
  async pdf(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrTrainingReportLink> {
    return this.reports.pdfLink({ principal, ability }, meta, id);
  }

  @Patch(':id/observations')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Guardar las observaciones del informe' })
  async observe(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrTrainingObservationsBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.reports.observe({ principal, ability }, meta, target, input);
  }

  @Get(':id/people/:employeeId/attempts')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar los intentos de una persona' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrPersonAttemptsResponse,
    description: 'Intentos enviados',
  })
  async personAttempts(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) id: string,
    @Param('employeeId', UUID) employeeId: string,
  ): Promise<HrPersonAttemptsResponse> {
    return { data: await this.attempts.ofPerson({ principal, ability }, id, employeeId) };
  }

  @Post(':id/actions/grant-attempt')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Habilitar otro intento a quien los agotó' })
  async grantAttempt(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrGrantAttemptBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.attempts.grant({ principal, ability }, meta, target, input.employee_id);
  }

  @Post(':id/actions/copy')
  @RequirePermission('hr.employee.read')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Cargar otra a partir de una copia, como borrador' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrTrainingCopied,
    description: 'Borrador creado',
  })
  async copy(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('idempotency-key') key: string | undefined,
  ): Promise<HrTrainingCopied> {
    const requestKey = idempotencyKeyFrom(key);
    return { id: await this.copies.copy({ principal, ability }, meta, requestKey, id) };
  }
}
