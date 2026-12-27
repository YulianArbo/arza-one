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
  Query,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  downloadLinkResponseSchema,
  employeeAccessLogQuerySchema,
  employeeAccessLogSchema,
  employeeSearchResponseSchema,
  recordResponseSchema,
  recordSectionSchema,
  saveRecordSchema,
  searchEmployeesSchema,
  verifyRecordItemSchema,
  type RecordSection,
} from '@arza/contracts';
import { createZodDto, ZodResponse, ZodValidationPipe } from 'nestjs-zod';
import { z } from 'zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeAccessLogs } from '../application/employee-access-log.js';
import { EmployeeRecordSections } from '../application/employee-record.js';
import { EmployeeSearch } from '../application/employee-search.js';

class SearchEmployeesBody extends createZodDto(searchEmployeesSchema) {}
class SearchEmployeesResponse extends createZodDto(employeeSearchResponseSchema) {}
class SaveRecordBody extends createZodDto(saveRecordSchema) {}
class RecordResponse extends createZodDto(recordResponseSchema) {}
class VerifyRecordItemBody extends createZodDto(verifyRecordItemSchema) {}
class RecordSupportLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
class AccessLogQuery extends createZodDto(employeeAccessLogQuerySchema) {}
class AccessLogResponse extends createZodDto(employeeAccessLogSchema) {}

const UUID = new ParseUUIDPipe({ version: '7' });
/** Las filas las identifica quien las crea en el navegador (UUID v4). */
const ITEM = new ZodValidationPipe(z.string().regex(/^[a-z0-9_-]{1,40}$/u));
const SECTION = new ZodValidationPipe(recordSectionSchema);
const VERIFIABLE = new ZodValidationPipe(z.enum(['studies', 'experience']));
const IF_MATCH = {
  name: 'If-Match',
  required: true,
  description: 'Versión de la sección; 0 si todavía no se ha guardado',
};

/** Versión de la sección; una que nadie ha guardado está en la 0. */
function sectionVersion(header: string | undefined): number {
  return header === '"0"' || header === '0' ? 0 : versionFromIfMatch(header);
}

/** Ficha del colaborador (B52): búsqueda sin lista abierta, pestañas y registro de consultas. */
@ApiTags('Talento Humano')
@Controller('v1/hr/employees')
@ApiPermissionErrors()
export class EmployeeRecordController {
  constructor(
    @Inject(EmployeeSearch) private readonly search: EmployeeSearch,
    @Inject(EmployeeRecordSections) private readonly sections: EmployeeRecordSections,
    @Inject(EmployeeAccessLogs) private readonly accessLogs: EmployeeAccessLogs,
  ) {}

  @Post('actions/search')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Buscar a un colaborador por documento o por nombre y apellido',
    description: 'Como máximo 10 resultados y 20 búsquedas por minuto. No hay lista abierta.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: SearchEmployeesResponse, description: 'Resultados' })
  async find(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Body() input: SearchEmployeesBody,
  ): Promise<SearchEmployeesResponse> {
    return this.search.find({ principal, ability }, meta, input);
  }

  @Get(':id/record/:section')
  @RequirePermission('hr.employee.read')
  @ApiOperation({
    summary: 'Consultar una sección de la ficha',
    description: 'La consulta queda en la auditoría.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: RecordResponse, description: 'Sección' })
  async read(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('section', SECTION) section: RecordSection,
  ): Promise<RecordResponse> {
    const viewer = { principal, ability };
    return { record: await this.sections.read(viewer, meta, { employeeId, section }) };
  }

  @Put(':id/record')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Guardar una sección de la ficha' })
  async save(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Headers('if-match') header: string | undefined,
    @Body() { change }: SaveRecordBody,
  ): Promise<void> {
    const version = sectionVersion(header);
    await this.sections.save({ principal, ability }, meta, { employeeId, version }, change);
  }

  @Post(':id/record/:section/:item/actions/verify')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Marcar un estudio o una experiencia como verificado' })
  async verify(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('section', VERIFIABLE) section: 'studies' | 'experience',
    @Param('item', ITEM) item: string,
    @Headers('if-match') header: string | undefined,
    @Body() { verified }: VerifyRecordItemBody,
  ): Promise<void> {
    const target = { employeeId, section, item, version: sectionVersion(header) };
    await this.sections.verify({ principal, ability }, meta, target, verified);
  }

  @Post(':id/record/:section/:item/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Obtener el enlace de un soporte de la ficha' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: RecordSupportLinkResponse,
    description: 'Enlace temporal',
  })
  async supportLink(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('section', SECTION) section: RecordSection,
    @Param('item', ITEM) item: string,
  ): Promise<RecordSupportLinkResponse> {
    const target = { employeeId, section, item };
    return this.sections.supportLink({ principal, ability }, meta, target);
  }

  @Get(':id/access-log')
  @RequirePermission('hr.file.read')
  @ApiOperation({ summary: 'Consultar quién abrió la ficha del colaborador' })
  @ZodResponse({ status: HttpStatus.OK, type: AccessLogResponse, description: 'Consultas' })
  async accessLog(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Query() { cursor }: AccessLogQuery,
  ): Promise<AccessLogResponse> {
    return this.accessLogs.list({ principal }, meta, id, cursor);
  }
}
