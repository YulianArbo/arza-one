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
import {
  decideEmployeeChangeSchema,
  downloadLinkResponseSchema,
  employeeChangeListSchema,
  hrCreatedResponseSchema,
  requestEmployeeChangeSchema,
} from '@arza/contracts';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeChanges } from '../application/employee-changes.js';

class ChangesResponse extends createZodDto(employeeChangeListSchema) {}
class RequestChangeBody extends createZodDto(requestEmployeeChangeSchema) {}
class DecideChangeBody extends createZodDto(decideEmployeeChangeSchema) {}
class RequestedChange extends createZodDto(hrCreatedResponseSchema) {}
class ChangeSupportLink extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

@ApiTags('Talento Humano')
@Controller('v1/hr')
@ApiPermissionErrors()
export class EmployeeChangesController {
  constructor(@Inject(EmployeeChanges) private readonly changes: EmployeeChanges) {}

  @Get('me/change-requests')
  @RequirePermission('hr.employee.read')
  @ZodResponse({ status: HttpStatus.OK, type: ChangesResponse, description: 'Solicitudes propias' })
  async mine(@CurrentPrincipal() principal: Principal): Promise<ChangesResponse> {
    return this.changes.list(principal);
  }

  @Post('me/change-requests')
  @RequirePermission('hr.employee.read')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: RequestedChange,
    description: 'Solicitud radicada',
  })
  async request(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: RequestChangeBody,
  ): Promise<RequestedChange> {
    return { id: await this.changes.request(principal, meta, body) };
  }

  @Get('employees/:id/change-requests')
  @RequirePermission('hr.employee.manage')
  @ZodResponse({
    status: HttpStatus.OK,
    type: ChangesResponse,
    description: 'Solicitudes del colaborador',
  })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) employeeId: string,
  ): Promise<ChangesResponse> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    return this.changes.list(principal, employeeId);
  }

  @Post('employees/:id/change-requests/:requestId/actions/decide')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la solicitud' })
  async decide(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('requestId', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() body: DecideChangeBody,
  ): Promise<void> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    await this.changes.decide(
      principal,
      meta,
      { employeeId, id, version: versionFromIfMatch(version) },
      body,
    );
  }

  @Post('employees/:id/change-requests/:requestId/support-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Abrir el soporte de una solicitud de cambio' })
  @ZodResponse({ status: HttpStatus.OK, type: ChangeSupportLink, description: 'Enlace temporal' })
  async supportLink(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('requestId', UUID) id: string,
  ): Promise<ChangeSupportLink> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    return this.changes.support(principal, meta, { employeeId, id });
  }
}
