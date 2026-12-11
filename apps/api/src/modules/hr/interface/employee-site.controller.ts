import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { errorResponseSchema, setEmployeeSiteSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeSite } from '../application/employee-site.js';

class SetEmployeeSiteRequest extends createZodDto(setEmployeeSiteSchema) {}
class ErrorResponse extends createZodDto(errorResponseSchema) {}

/** Sede de trabajo del colaborador en la ficha (B51, E7, decisión 58). */
@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/site')
@ApiPermissionErrors()
export class EmployeeSiteController {
  constructor(@Inject(EmployeeSite) private readonly site: EmployeeSite) {}

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del colaborador' })
  @ApiOperation({
    summary: 'Indicar o quitar la sede de trabajo del colaborador',
    description: 'Sin sede, le aplican los peligros de sus cargos en todas las sedes.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Sede cambiada' })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    type: ErrorResponse.Output,
    description: 'Otra persona cambió la ficha',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    type: ErrorResponse.Output,
    description: 'La sede no existe o no está activa',
  })
  async setSite(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() body: SetEmployeeSiteRequest,
  ): Promise<void> {
    await this.site.set(
      principal,
      { employeeId: id, version: versionFromIfMatch(version), siteId: body.site_id },
      meta,
    );
  }
}
