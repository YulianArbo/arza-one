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
  Patch,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createDisciplinaryFaultSchema,
  disciplinaryFaultListResponseSchema,
  hrCreatedResponseSchema,
  updateDisciplinaryFaultSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { DisciplinaryFaults } from '../application/disciplinary-faults.js';

class FaultListResponse extends createZodDto(disciplinaryFaultListResponseSchema) {}
class CreateFaultBody extends createZodDto(createDisciplinaryFaultSchema) {}
class UpdateFaultBody extends createZodDto(updateDisciplinaryFaultSchema) {}
class FaultCreatedResponse extends createZodDto(hrCreatedResponseSchema) {}

// Faltas del Reglamento Interno de Trabajo (B51, E6.1, decisión 51): solo Talento humano las
// registra, tal como las dice el reglamento vigente, con las sanciones que prevé.

@ApiTags('Talento Humano')
@Controller('v1/hr/disciplinary-faults')
@ApiPermissionErrors()
@RequirePermission('hr.disciplinary.manage')
export class DisciplineFaultsController {
  constructor(@Inject(DisciplinaryFaults) private readonly faults: DisciplinaryFaults) {}

  @Get()
  @ApiOperation({ summary: 'Consultar las faltas del reglamento interno' })
  @ZodResponse({ status: HttpStatus.OK, type: FaultListResponse, description: 'Faltas' })
  async list(@CurrentPrincipal() principal: Principal): Promise<FaultListResponse> {
    return { data: await this.faults.list(principal) };
  }

  @Post()
  @ApiOperation({ summary: 'Registrar una falta del reglamento interno' })
  @ZodResponse({ status: HttpStatus.CREATED, type: FaultCreatedResponse, description: 'Creada' })
  async create(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() input: CreateFaultBody,
  ): Promise<FaultCreatedResponse> {
    return { id: await this.faults.create(principal, meta, input) };
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la falta' })
  @ApiOperation({ summary: 'Corregir o desactivar una falta del reglamento interno' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: UpdateFaultBody,
  ): Promise<void> {
    await this.faults.update(principal, meta, { id, version: versionFromIfMatch(version) }, input);
  }
}
