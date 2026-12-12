import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  positionFileRequirementsSchema,
  updatePositionFileRequirementsSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { PositionFileRequirementsUseCase } from '../application/position-file-requirements.js';

class RequirementsResponse extends createZodDto(positionFileRequirementsSchema) {}
class UpdateRequirementsBody extends createZodDto(updatePositionFileRequirementsSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Soportes del expediente según el cargo (B51, E3). Guardar reemplaza la lista completa.

@ApiTags('Talento Humano')
@Controller('v1/hr/positions/:id/file-requirements')
@ApiPermissionErrors()
@RequirePermission('hr.employee.manage')
export class PositionFileRequirementsController {
  constructor(
    @Inject(PositionFileRequirementsUseCase)
    private readonly requirements: PositionFileRequirementsUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Soportes del expediente que pide un cargo' })
  @ZodResponse({ status: HttpStatus.OK, type: RequirementsResponse, description: 'Soportes' })
  async get(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) positionId: string,
  ): Promise<RequirementsResponse> {
    return this.requirements.get(principal, positionId);
  }

  @Put()
  @ApiOperation({ summary: 'Definir los soportes del expediente de un cargo' })
  @ZodResponse({ status: HttpStatus.OK, type: RequirementsResponse, description: 'Soportes' })
  async replace(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) positionId: string,
    @Body() input: UpdateRequirementsBody,
  ): Promise<RequirementsResponse> {
    return this.requirements.replace(principal, meta, positionId, input);
  }
}
