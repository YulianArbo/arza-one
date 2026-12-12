import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Inject, Put } from '@nestjs/common';
import { employeeContactSchema, myEmployeeContactSchema } from '@arza/contracts';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeContacts } from '../application/employee-contact.js';

class ContactBody extends createZodDto(employeeContactSchema) {}
class ContactResponse extends createZodDto(myEmployeeContactSchema) {}

@ApiTags('Talento Humano')
@Controller('v1/hr/me/contact')
@ApiPermissionErrors()
@RequirePermission('hr.employee.read')
export class MyContactController {
  constructor(@Inject(EmployeeContacts) private readonly contacts: EmployeeContacts) {}

  @Get()
  @ApiOperation({ summary: 'Consultar mis datos personales de contacto' })
  @ZodResponse({ status: HttpStatus.OK, type: ContactResponse, description: 'Datos propios' })
  async get(@CurrentPrincipal() principal: Principal): Promise<ContactResponse> {
    return this.contacts.mine(principal);
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del expediente' })
  @ApiOperation({ summary: 'Actualizar mis datos personales de contacto' })
  async save(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('if-match') version: string | undefined,
    @Body() body: ContactBody,
  ): Promise<void> {
    await this.contacts.save(principal, meta, versionFromIfMatch(version), body);
  }
}
