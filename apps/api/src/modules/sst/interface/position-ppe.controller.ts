import {
  Body,
  Controller,
  Delete,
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
  addPositionPpeSchema,
  positionPpeListResponseSchema,
  ppeStatusListResponseSchema,
  sstCreatedResponseSchema,
  updatePositionPpeSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { PositionPpeRequirements } from '../application/position-ppe.js';

class SstPositionPpeListResponse extends createZodDto(positionPpeListResponseSchema) {}
class SstAddPositionPpeBody extends createZodDto(addPositionPpeSchema) {}
class SstUpdatePositionPpeBody extends createZodDto(updatePositionPpeSchema) {}
class SstPpeStatusListResponse extends createZodDto(ppeStatusListResponseSchema) {}
class SstCreatedResponse extends createZodDto(sstCreatedResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// EPP por cargo y lo que le falta a cada colaborador (B51, E7, decisiones 59 y 60).

@ApiTags('Seguridad y salud en el trabajo')
@Controller('v1/sst')
@ApiPermissionErrors()
export class PositionPpeController {
  constructor(
    @Inject(PositionPpeRequirements) private readonly requirements: PositionPpeRequirements,
  ) {}

  @Get('position-ppe')
  @RequirePermission('sst.read')
  @ApiOperation({ summary: 'Consultar los elementos de protección que necesita cada cargo' })
  @ZodResponse({ status: HttpStatus.OK, type: SstPositionPpeListResponse, description: 'EPP' })
  async list(@CurrentPrincipal() principal: Principal): Promise<SstPositionPpeListResponse> {
    return { data: await this.requirements.list(principal) };
  }

  @Post('position-ppe')
  @RequirePermission('sst.ppe.manage')
  @ApiOperation({ summary: 'Agregar un elemento de protección a un cargo' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SstCreatedResponse, description: 'Agregado' })
  async add(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() input: SstAddPositionPpeBody,
  ): Promise<SstCreatedResponse> {
    return { id: await this.requirements.add(principal, meta, input) };
  }

  @Patch('position-ppe/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.ppe.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cambiar la cantidad o la renovación de un elemento del cargo' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SstUpdatePositionPpeBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.requirements.update(principal, meta, target, input);
  }

  @Delete('position-ppe/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.ppe.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Quitar un elemento de protección de un cargo' })
  async remove(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    await this.requirements.remove(principal, meta, { id, version: versionFromIfMatch(version) });
  }

  @Get('employees/:id/ppe-status')
  @RequirePermission('sst.read')
  @ApiOperation({
    summary: 'Elementos de protección que necesita un colaborador por sus cargos, con su estado',
    description: 'Pendiente de entrega, entregado o por renovar según la última entrega.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: SstPpeStatusListResponse, description: 'Estado' })
  async status(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) id: string,
  ): Promise<SstPpeStatusListResponse> {
    return { data: await this.requirements.statusOf(principal, id) };
  }
}
