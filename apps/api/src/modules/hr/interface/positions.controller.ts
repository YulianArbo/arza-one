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
  assignPositionSchema,
  confirmPositionReviewSchema,
  endPositionSchema,
  hrCreatedResponseSchema,
  linkableAccountListResponseSchema,
  noticeListResponseSchema,
  pendingPositionReviewListResponseSchema,
  positionHistoryResponseSchema,
  registerEmployeeResponseSchema,
  registerEmployeeSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeRegistration } from '../application/employee-registration.js';
import { PositionAssignments } from '../application/position-assignments.js';

class EmployeeNoticesResponse extends createZodDto(noticeListResponseSchema) {}
class RegisterEmployeeBody extends createZodDto(registerEmployeeSchema) {}
class RegisterEmployeeResponse extends createZodDto(registerEmployeeResponseSchema) {}
class LinkableAccountListResponse extends createZodDto(linkableAccountListResponseSchema) {}
class PositionHistoryResponse extends createZodDto(positionHistoryResponseSchema) {}
class AssignPositionBody extends createZodDto(assignPositionSchema) {}
class EndPositionBody extends createZodDto(endPositionSchema) {}
class ConfirmReviewBody extends createZodDto(confirmPositionReviewSchema) {}
class AssignmentCreatedResponse extends createZodDto(hrCreatedResponseSchema) {}
class PendingReviewListResponse extends createZodDto(pendingPositionReviewListResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Ficha del personal que ya trabaja y cargos con historial (B51, E1).
@ApiTags('Talento Humano')
@Controller('v1/hr')
@ApiPermissionErrors()
export class PositionsController {
  constructor(
    @Inject(EmployeeRegistration) private readonly registration: EmployeeRegistration,
    @Inject(PositionAssignments) private readonly positions: PositionAssignments,
  ) {}

  @Get('employee-authorization-notices')
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Consultar el texto vigente de autorización del colaborador' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: EmployeeNoticesResponse,
    description: 'Autorización del colaborador',
  })
  async notices(@CurrentPrincipal() principal: Principal): Promise<EmployeeNoticesResponse> {
    return { data: await this.registration.notices(principal) };
  }

  @Get('linkable-accounts')
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Consultar las cuentas internas que aún no tienen ficha' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: LinkableAccountListResponse,
    description: 'Cuentas sin ficha',
  })
  async accounts(@CurrentPrincipal() principal: Principal): Promise<LinkableAccountListResponse> {
    return { data: await this.registration.accounts(principal) };
  }

  @Post('employees')
  @RequirePermission('hr.employee.manage')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Registrar la ficha de una persona que ya trabaja en la empresa' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: RegisterEmployeeResponse,
    description: 'Ficha registrada',
  })
  async register(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: RegisterEmployeeBody,
  ): Promise<RegisterEmployeeResponse> {
    return this.registration.register(principal, meta, idempotencyKeyFrom(key), input);
  }

  @Get('employees/:id/positions')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar los cargos del colaborador y su historial' })
  @ZodResponse({ status: HttpStatus.OK, type: PositionHistoryResponse, description: 'Cargos' })
  async history(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) id: string,
  ): Promise<PositionHistoryResponse> {
    return this.positions.history({ principal, ability }, id);
  }

  @Post('employees/:id/positions')
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del colaborador' })
  @ApiOperation({ summary: 'Asignar un cargo principal o adicional' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: AssignmentCreatedResponse,
    description: 'Cargo asignado',
  })
  async assign(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: AssignPositionBody,
  ): Promise<AssignmentCreatedResponse> {
    const target = { id, version: versionFromIfMatch(version) };
    return { id: await this.positions.assign(principal, meta, target, input) };
  }

  @Post('employees/:id/positions/:assignment/actions/end')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la asignación' })
  @ApiOperation({ summary: 'Terminar un cargo adicional' })
  async end(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('assignment', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: EndPositionBody,
  ): Promise<void> {
    const target = { employeeId, id, version: versionFromIfMatch(version) };
    await this.positions.end(principal, meta, target, input);
  }

  @Post('employees/:id/position-review/actions/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la revisión' })
  @ApiOperation({ summary: 'Confirmar el cargo de la ficha después de la migración' })
  async confirm(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Body() _input: ConfirmReviewBody,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    await this.positions.confirmReview(principal, meta, {
      employeeId,
      version: versionFromIfMatch(version),
    });
  }

  @Get('position-reviews')
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Consultar las fichas con el cargo por confirmar' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: PendingReviewListResponse,
    description: 'Cargos por confirmar',
  })
  async reviews(@CurrentPrincipal() principal: Principal): Promise<PendingReviewListResponse> {
    return { data: await this.positions.pendingReviews(principal) };
  }
}
