import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cancelContractAmendmentSchema,
  contractAmendmentCreatedSchema,
  contractAmendmentListResponseSchema,
  downloadLinkResponseSchema,
  prepareContractAmendmentSchema,
  signContractAmendmentSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import {
  RecentAuthentication,
  RequirePermission,
} from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { ContractAmendments } from '../application/contract-amendments.js';

class PrepareAmendmentBody extends createZodDto(prepareContractAmendmentSchema) {}
class SignAmendmentBody extends createZodDto(signContractAmendmentSchema) {}
class CancelAmendmentBody extends createZodDto(cancelContractAmendmentSchema) {}
class AmendmentListResponse extends createZodDto(contractAmendmentListResponseSchema) {}
class AmendmentCreatedResponse extends createZodDto(contractAmendmentCreatedSchema) {}
class AmendmentLinkResponse extends createZodDto(downloadLinkResponseSchema) {}

const UUID = new ParseUUIDPipe({ version: '7' });

/** Prórrogas y otrosíes del contrato laboral (B51, E4.2). */
@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/contract/amendments')
@ApiPermissionErrors()
export class ContractAmendmentsController {
  constructor(@Inject(ContractAmendments) private readonly amendments: ContractAmendments) {}

  @Get()
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Listar las prórrogas y otrosíes del contrato laboral',
    description: 'El colaborador ve solo las suyas ya firmadas.',
  })
  @ZodResponse({
    status: HttpStatus.OK,
    type: AmendmentListResponse,
    description: 'Modificaciones',
  })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) id: string,
  ): Promise<AmendmentListResponse> {
    return { data: await this.amendments.list({ principal, ability }, id) };
  }

  @Post()
  @RequirePermission('hr.employee.manage')
  @ApiIdempotencyKey()
  @ApiOperation({
    summary: 'Preparar una prórroga u otrosí',
    description:
      'Con un PDF propio sale a firma de una vez: firman el colaborador, con su correo de trabajo, y luego la persona de la Dirección elegida. Sin él, se genera con el formato oficial para revisarlo.',
  })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: AmendmentCreatedResponse,
    description: 'Modificación preparada',
  })
  async prepare(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: PrepareAmendmentBody,
  ): Promise<AmendmentCreatedResponse> {
    return this.amendments.prepare(
      principal,
      meta,
      { employeeId, key: idempotencyKeyFrom(key) },
      input,
    );
  }

  @Post(':amendmentId/actions/send')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la modificación' })
  @ApiOperation({ summary: 'Enviar a firma el otrosí generado, después de revisarlo' })
  async send(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('amendmentId', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { employeeId, id, version: versionFromIfMatch(version) };
    await this.amendments.send(principal, meta, target);
  }

  @Post(':amendmentId/actions/sign')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.salary.read')
  @RecentAuthentication()
  @ApiOperation({ summary: 'Firmar la prórroga u otrosí por la empresa' })
  async sign(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('amendmentId', UUID) id: string,
    @Body() input: SignAmendmentBody,
  ): Promise<void> {
    await this.amendments.sign(principal, meta, { employeeId, id, accepted: input.accept });
  }

  @Post(':amendmentId/actions/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la modificación' })
  @ApiOperation({ summary: 'Anular una prórroga u otrosí en preparación o en firma' })
  async cancel(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('amendmentId', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: CancelAmendmentBody,
  ): Promise<void> {
    await this.amendments.cancel(
      principal,
      meta,
      { employeeId, id, version: versionFromIfMatch(version) },
      input.reason,
    );
  }

  @Post(':amendmentId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Obtener el enlace privado del PDF de la prórroga u otrosí' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: AmendmentLinkResponse,
    description: 'Enlace temporal',
  })
  async download(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('amendmentId', UUID) id: string,
  ): Promise<AmendmentLinkResponse> {
    return this.amendments.documentLink({ principal, ability }, meta, { employeeId, id });
  }

  @Post(':amendmentId/evidence-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Obtener el enlace del certificado de evidencias de la prórroga u otrosí',
    description: 'Solo para Talento Humano y para quien firmó por la empresa.',
  })
  @ZodResponse({
    status: HttpStatus.OK,
    type: AmendmentLinkResponse,
    description: 'Enlace temporal',
  })
  async evidence(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('amendmentId', UUID) id: string,
  ): Promise<AmendmentLinkResponse> {
    return this.amendments.evidenceLink({ principal, ability }, meta, { employeeId, id });
  }
}
