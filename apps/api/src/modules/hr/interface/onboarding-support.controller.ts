import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { downloadLinkResponseSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeChecklists } from '../application/employee-checklists.js';

class TaskSupportLinkResponse extends createZodDto(downloadLinkResponseSchema) {}

// Soporte con el que se completó una tarea de inducción (B51, E7.2, decisión 61). Lo abre Talento
// humano, que revisa la inducción; el enlace es temporal y la descarga queda en la auditoría.
@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/onboarding/:taskId')
@ApiPermissionErrors()
@RequirePermission('hr.employee.manage')
export class OnboardingSupportController {
  constructor(@Inject(EmployeeChecklists) private readonly checklists: EmployeeChecklists) {}

  @Post('support/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Obtener el enlace del soporte de una tarea de inducción' })
  @ZodResponse({ status: HttpStatus.OK, type: TaskSupportLinkResponse, description: 'Enlace' })
  async supportLink(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', new ParseUUIDPipe({ version: '7' })) employeeId: string,
    @Param('taskId', new ParseUUIDPipe({ version: '7' })) taskId: string,
  ): Promise<TaskSupportLinkResponse> {
    return this.checklists.taskSupportLink(principal, meta, { employeeId, taskId });
  }
}
