import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  openedMaterialResponseSchema,
  ownInternalTrainingDetailSchema,
  ownInternalTrainingListResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { MyInternalTrainings } from '../application/my-internal-trainings.js';

class HrOwnInternalTrainingsResponse extends createZodDto(ownInternalTrainingListResponseSchema) {}
class HrOwnInternalTrainingResponse extends createZodDto(ownInternalTrainingDetailSchema) {}
class HrOpenedMaterialResponse extends createZodDto(openedMaterialResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Mis capacitaciones (B53): la persona sale siempre de la sesión.

@ApiTags('Talento Humano')
@Controller('v1/hr/me/internal-trainings')
@ApiPermissionErrors()
export class MyInternalTrainingsController {
  constructor(@Inject(MyInternalTrainings) private readonly trainings: MyInternalTrainings) {}

  @Get()
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar las capacitaciones que le llegan y las que terminó' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrOwnInternalTrainingsResponse,
    description: 'Mis capacitaciones',
  })
  async list(@CurrentPrincipal() principal: Principal): Promise<HrOwnInternalTrainingsResponse> {
    return { data: await this.trainings.list(principal) };
  }

  @Get(':id')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar una capacitación con su material' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrOwnInternalTrainingResponse,
    description: 'Capacitación',
  })
  async detail(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) id: string,
  ): Promise<HrOwnInternalTrainingResponse> {
    return this.trainings.get(principal, id);
  }

  @Post(':id/materials/:materialId/actions/open')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Abrir un material; queda registrado que lo abrió' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrOpenedMaterialResponse,
    description: 'Enlace del archivo o de la página',
  })
  async open(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('materialId', UUID) materialId: string,
  ): Promise<HrOpenedMaterialResponse> {
    return this.trainings.open(principal, meta, id, materialId);
  }
}
