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
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  createOrgChartRequestSchema,
  orgChartListResponseSchema,
  orgChartSchema,
  saveOrgChartRequestSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { hasPermission, type AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { OrgChartsUseCase } from '../application/org-charts.js';
import { ApiCoreWriteErrors, ApiIfMatch, CoreCreatedResponse } from './core-openapi.js';

class OrgChartListResponse extends createZodDto(orgChartListResponseSchema) {}
class OrgChartResponse extends createZodDto(orgChartSchema) {}
class CreateOrgChartRequest extends createZodDto(createOrgChartRequestSchema) {}
class SaveOrgChartRequest extends createZodDto(saveOrgChartRequestSchema) {}

/**
 * Organigrama DC-SGC-001 como diagrama (B49, E4): la vista general y una por gerencia, con iconos,
 * colores y líneas jerárquicas o funcionales. Se ve con core.org.read y se edita con
 * core.org.manage; cada guardado queda en la auditoría.
 */
@ApiTags('Empresa y organización')
@Controller('v1/org-charts')
@ApiPermissionErrors()
export class OrgChartsController {
  constructor(@Inject(OrgChartsUseCase) private readonly charts: OrgChartsUseCase) {}

  @RequirePermission('core.org.read')
  @Get()
  @ApiOperation({ summary: 'Vistas del organigrama' })
  @ZodResponse({ status: HttpStatus.OK, type: OrgChartListResponse, description: 'Vistas' })
  async list(@CurrentPrincipal() principal: Principal): Promise<OrgChartListResponse> {
    return this.charts.list(principal);
  }

  @RequirePermission('core.org.manage')
  @Post()
  @ApiOperation({ summary: 'Crear una vista vacía del organigrama' })
  @ApiResponse({ status: HttpStatus.CREATED, type: CoreCreatedResponse, description: 'Creada' })
  @ApiCoreWriteErrors()
  async create(
    @CurrentPrincipal() principal: Principal,
    @Body() body: CreateOrgChartRequest,
    @Meta() meta: RequestMeta,
  ): Promise<CoreCreatedResponse> {
    return { id: await this.charts.create(principal, body, meta) };
  }

  @RequirePermission('core.org.read')
  @Get(':id')
  @ApiOperation({
    summary: 'Una vista con sus cajas, líneas y las personas de cada cargo',
    description: 'can_edit dice si la persona puede guardarla (core.org.manage).',
  })
  @ZodResponse({ status: HttpStatus.OK, type: OrgChartResponse, description: 'Vista' })
  async get(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<OrgChartResponse> {
    return this.charts.get(principal, id, hasPermission(ability, 'core.org.manage'));
  }

  @RequirePermission('core.org.manage')
  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Guardar una vista del organigrama',
    description: 'Reemplaza sus cajas y líneas. Los enlaces a cargos y áreas deben existir.',
  })
  @ApiIfMatch()
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Guardada' })
  @ApiCoreWriteErrors()
  async save(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: SaveOrgChartRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.charts.save(principal, { id, version: versionFromIfMatch(ifMatch) }, body, meta);
  }
}
