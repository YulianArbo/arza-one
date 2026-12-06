import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { completeOnboardingTaskSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeeChecklists } from '../application/employee-checklists.js';

class CompleteTaskBody extends createZodDto(completeOnboardingTaskSchema) {}

@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id')
@ApiPermissionErrors()
@ApiHeader({ name: 'If-Match', required: true, description: 'Versión del registro' })
@RequirePermission('hr.employee.manage')
export class EmployeeChecklistsController {
  constructor(@Inject(EmployeeChecklists) private readonly checklists: EmployeeChecklists) {}

  @Post('onboarding/:taskId/actions/complete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Registrar que se completó una tarea de inducción' })
  async completeTask(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', new ParseUUIDPipe({ version: '7' })) employeeId: string,
    @Param('taskId', new ParseUUIDPipe({ version: '7' })) taskId: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: CompleteTaskBody,
  ): Promise<void> {
    await this.checklists.completeTask(
      principal,
      meta,
      { employeeId, taskId, version: versionFromIfMatch(version) },
      input,
    );
  }
}
