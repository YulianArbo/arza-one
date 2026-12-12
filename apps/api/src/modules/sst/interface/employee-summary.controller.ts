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
import { sstEmployeeSummarySchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { SstEmployeeSummaries } from '../application/employee-summary.js';

class SstEmployeeSummaryResponse extends createZodDto(sstEmployeeSummarySchema) {}

// Resumen de SST en la ficha del colaborador (B51, E7.2, decisión 62). Es POST porque, para quien
// tiene `sst.medical.read`, la consulta del concepto y las restricciones queda en la auditoría.
@ApiTags('Seguridad y salud en el trabajo')
@Controller('v1/sst/employees/:id')
@ApiPermissionErrors()
@RequirePermission('sst.read')
export class SstEmployeeSummaryController {
  constructor(@Inject(SstEmployeeSummaries) private readonly summaries: SstEmployeeSummaries) {}

  @Post('summary')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Consultar el resumen de SST de un colaborador',
    description:
      'Riesgos, EPP, inducción de SST y próxima evaluación médica. El concepto y las ' +
      'restricciones solo con sst.medical.read, y esa consulta queda en la auditoría.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: SstEmployeeSummaryResponse, description: 'Resumen' })
  async summary(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', new ParseUUIDPipe({ version: '7' })) employeeId: string,
  ): Promise<SstEmployeeSummaryResponse> {
    return this.summaries.summary({ principal, ability }, meta, employeeId);
  }
}
