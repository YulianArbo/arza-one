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
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  attachFileSupportSchema,
  downloadLinkResponseSchema,
  fileSupportListResponseSchema,
  reviewFileSupportSchema,
  updateFileEntrySchema,
  withdrawFileSupportSchema,
  type FileItemCode,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import {
  RecentAuthentication,
  RequirePermission,
} from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeFile } from '../application/employee-file.js';
import { EmployeeFileHistory } from '../application/employee-file-history.js';
import { FileItemPipe } from './file-item.pipe.js';

class UpdateFileEntryBody extends createZodDto(updateFileEntrySchema) {}
class AttachSupportBody extends createZodDto(attachFileSupportSchema) {}
class ReviewSupportBody extends createZodDto(reviewFileSupportSchema) {}
class WithdrawSupportBody extends createZodDto(withdrawFileSupportSchema) {}
class SupportListResponse extends createZodDto(fileSupportListResponseSchema) {}
class SupportLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del ítem' };

// Historia laboral del colaborador (B51, E3, formato RE-GTH-002). Escribir exige administrar
// colaboradores y ver la historia laboral; retirar un soporte, el permiso propio y confirmar la
// identidad (decisión 16).

function assertSeesFile(ability: AppAbility): void {
  if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
}

@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/file')
@ApiPermissionErrors()
export class EmployeeFileController {
  constructor(
    @Inject(EmployeeFile) private readonly file: EmployeeFile,
    @Inject(EmployeeFileHistory) private readonly history: EmployeeFileHistory,
  ) {}

  @Put(':item')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Marcar el estado de un ítem de la historia laboral' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('item', FileItemPipe) item: FileItemCode,
    @Headers('if-match') version: string | undefined,
    @Body() input: UpdateFileEntryBody,
  ): Promise<void> {
    assertSeesFile(ability);
    const target = { employeeId, item, version: versionFromIfMatch(version) };
    await this.file.update(principal, meta, target, input);
  }

  @Post(':item/supports')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Adjuntar el soporte de un ítem: queda recibido' })
  async attach(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('item', FileItemPipe) item: FileItemCode,
    @Headers('if-match') version: string | undefined,
    @Body() input: AttachSupportBody,
  ): Promise<void> {
    assertSeesFile(ability);
    const target = { employeeId, item, version: versionFromIfMatch(version) };
    await this.file.attach(principal, meta, target, input);
  }

  @Post(':item/actions/review')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Revisar el soporte que subió el colaborador' })
  async review(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('item', FileItemPipe) item: FileItemCode,
    @Headers('if-match') version: string | undefined,
    @Body() input: ReviewSupportBody,
  ): Promise<void> {
    assertSeesFile(ability);
    const target = { employeeId, item, version: versionFromIfMatch(version) };
    await this.file.review(principal, meta, target, input);
  }

  @Post(':item/actions/withdraw')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.file.withdraw')
  @RecentAuthentication()
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Retirar el soporte vigente de un ítem, con su motivo' })
  async withdraw(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('item', FileItemPipe) item: FileItemCode,
    @Headers('if-match') version: string | undefined,
    @Body() input: WithdrawSupportBody,
  ): Promise<void> {
    const target = { employeeId, item, version: versionFromIfMatch(version) };
    await this.file.withdraw(principal, meta, target, input);
  }

  @Get(':item/supports')
  @RequirePermission('hr.file.read')
  @ApiOperation({ summary: 'Historial de versiones del soporte de un ítem' })
  @ZodResponse({ status: HttpStatus.OK, type: SupportListResponse, description: 'Versiones' })
  async supports(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) employeeId: string,
    @Param('item', FileItemPipe) item: FileItemCode,
  ): Promise<SupportListResponse> {
    return { data: await this.history.list(principal, { employeeId, item }) };
  }

  @Post('supports/:supportId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.file.read')
  @ApiOperation({ summary: 'Abrir una versión del soporte de la historia laboral' })
  @ZodResponse({ status: HttpStatus.OK, type: SupportLinkResponse, description: 'Enlace temporal' })
  async supportLink(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('supportId', UUID) supportId: string,
  ): Promise<SupportLinkResponse> {
    return this.history.link(principal, meta, { employeeId, supportId });
  }
}
