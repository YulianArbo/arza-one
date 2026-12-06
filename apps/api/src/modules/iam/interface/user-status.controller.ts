import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { errorResponseSchema, userStatusChangeRequestSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import {
  RecentAuthentication,
  RequirePermission,
} from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { AccountStatusUseCase } from '../application/account-status.js';

// El nombre de la clase es el nombre del esquema en el OpenAPI.
class UserStatusChangeRequest extends createZodDto(userStatusChangeRequestSchema) {}
class ErrorResponse extends createZodDto(errorResponseSchema) {}

const USER_ID = new ParseUUIDPipe();

/**
 * Inactivar y reactivar cuentas internas desde Administración → Usuarios (B51, E2). Cada acción
 * pide un motivo, queda en la auditoría y nunca se hace sobre la propia cuenta.
 */
@ApiTags('Usuarios y roles')
@Controller('v1/users')
@ApiPermissionErrors()
export class UserStatusController {
  constructor(@Inject(AccountStatusUseCase) private readonly status: AccountStatusUseCase) {}

  @RequirePermission('iam.user.lock')
  @Post(':id/actions/deactivate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Inactivar una cuenta interna y cerrar sus sesiones',
    description:
      'Quien tiene ficha de colaborador activa se retira desde Talento Humano. Siempre queda al ' +
      'menos una cuenta que administra la plataforma.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Cuenta inactiva' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    type: ErrorResponse.Output,
    description: 'No existe',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    type: ErrorResponse.Output,
    description: 'Ya inactiva, con ficha activa, del portal o la última que administra',
  })
  async deactivate(
    @CurrentPrincipal() principal: Principal,
    @Param('id', USER_ID) userId: string,
    @Body() body: UserStatusChangeRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.status.deactivate({ principal, userId, reason: body.reason, meta });
  }

  @RequirePermission('iam.user.reactivate')
  @RecentAuthentication()
  @Post(':id/actions/reactivate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Reactivar una cuenta interna inactiva',
    description:
      'Conserva identificador, número y correo. Vuelve invitada, sin contraseña, sin segundo ' +
      'factor y sin roles, y recibe una invitación nueva. Exige confirmar la identidad.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Cuenta reactivada e invitada' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    type: ErrorResponse.Output,
    description: 'No existe',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    type: ErrorResponse.Output,
    description: 'La cuenta no está inactiva o es del portal',
  })
  async reactivate(
    @CurrentPrincipal() principal: Principal,
    @Param('id', USER_ID) userId: string,
    @Body() body: UserStatusChangeRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.status.reactivate({ principal, userId, reason: body.reason, meta });
  }
}
