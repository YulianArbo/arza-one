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
  Query,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cancelHiringSchema,
  companySignerListResponseSchema,
  downloadLinkResponseSchema,
  employeeDetailQuerySchema,
  employeeDetailResponseSchema,
  employeeListResponseSchema,
  signHiringSchema,
  type FileItemCode,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import {
  RecentAuthentication,
  RequirePermission,
} from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { Hiring } from '../application/hiring.js';
import { EmployeeChecklists } from '../application/employee-checklists.js';
import { EmployeeRecords } from '../application/employee-records.js';
import { FileItemPipe } from './file-item.pipe.js';

class SignHiringBody extends createZodDto(signHiringSchema) {}
class CancelHiringBody extends createZodDto(cancelHiringSchema) {}
class EmployeeDetailQuery extends createZodDto(employeeDetailQuerySchema) {}
class EmployeeListResponse extends createZodDto(employeeListResponseSchema) {}
class EmployeeDetailResponse extends createZodDto(employeeDetailResponseSchema) {}
class ContractDownloadLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
class CompanySignerListResponse extends createZodDto(companySignerListResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

@ApiTags('Talento Humano')
@Controller('v1/hr/employees')
@ApiPermissionErrors()
export class EmploymentController {
  constructor(
    @Inject(Hiring) private readonly hiring: Hiring,
    @Inject(EmployeeRecords) private readonly records: EmployeeRecords,
    @Inject(EmployeeChecklists) private readonly checklists: EmployeeChecklists,
  ) {}

  @Get('company-signers')
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Consultar las personas de Dirección que pueden firmar' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: CompanySignerListResponse,
    description: 'Firmantes de la empresa',
  })
  async companySigners(
    @CurrentPrincipal() principal: Principal,
  ): Promise<CompanySignerListResponse> {
    return { data: await this.hiring.companySigners(principal) };
  }

  @Post(':id/actions/cancel-hiring')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del colaborador' })
  @ApiOperation({ summary: 'Anular una vinculación pendiente' })
  async cancel(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: CancelHiringBody,
  ): Promise<void> {
    await this.hiring.cancel(
      principal,
      meta,
      { id, version: versionFromIfMatch(version) },
      input.reason,
    );
  }

  @Get()
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Consultar colaboradores',
    description:
      'La Dirección ve toda la planta; Talento Humano, las vinculaciones pendientes; los demás, su ficha. Para abrir otra ficha se busca a la persona.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: EmployeeListResponse, description: 'Colaboradores' })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
  ): Promise<EmployeeListResponse> {
    return { data: await this.records.list({ principal, ability }) };
  }

  @Get(':id')
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Consultar la ficha del colaborador',
    description: 'La consulta de la ficha de otra persona queda en la auditoría.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: EmployeeDetailResponse, description: 'Colaborador' })
  async detail(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Query() { view }: EmployeeDetailQuery,
  ): Promise<EmployeeDetailResponse> {
    return this.records.detail({ principal, ability }, meta, id, view);
  }

  @Post(':id/contract/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Obtener el enlace privado del contrato laboral' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: ContractDownloadLinkResponse,
    description: 'Enlace temporal',
  })
  async download(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<ContractDownloadLinkResponse> {
    return this.records.contractLink({ principal, ability }, meta, id);
  }

  @Post(':id/contract/evidence-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Obtener el enlace del certificado de evidencias de la firma del contrato',
    description:
      'Solo para Talento Humano y para quien firmó por la empresa; el colaborador recibe su copia por correo.',
  })
  @ZodResponse({
    status: HttpStatus.OK,
    type: ContractDownloadLinkResponse,
    description: 'Enlace temporal',
  })
  async evidence(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<ContractDownloadLinkResponse> {
    return this.records.evidenceLink({ principal, ability }, meta, id);
  }

  @Post(':id/file/:item/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.file.read')
  @ApiOperation({ summary: 'Obtener el enlace de un soporte de la historia laboral' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: ContractDownloadLinkResponse,
    description: 'Enlace temporal',
  })
  async downloadSupport(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('item', FileItemPipe) item: FileItemCode,
  ): Promise<ContractDownloadLinkResponse> {
    return this.checklists.supportLink(principal, meta, { employeeId, item });
  }

  @Post(':id/actions/activate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del colaborador' })
  @ApiOperation({ summary: 'Vincular al colaborador con el contrato firmado' })
  async activate(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    await this.hiring.activate(principal, meta, id, versionFromIfMatch(version));
  }

  @Post(':id/contract/actions/sign')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.salary.read')
  @RecentAuthentication()
  @ApiOperation({ summary: 'Firmar el contrato laboral por la empresa' })
  async sign(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Body() input: SignHiringBody,
  ): Promise<void> {
    await this.hiring.sign(principal, meta, id, input.accept);
  }
}
