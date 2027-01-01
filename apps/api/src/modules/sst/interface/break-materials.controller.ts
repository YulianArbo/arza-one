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
  downloadLinkResponseSchema,
  managedBreakMaterialListResponseSchema,
  saveBreakMaterialSchema,
  sstCreatedResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { BreakMaterials } from '../application/break-materials.js';
import { SstSupportLinks } from '../application/support-links.js';

class SstManagedMaterialsResponse extends createZodDto(managedBreakMaterialListResponseSchema) {}
class SstSaveBreakMaterialBody extends createZodDto(saveBreakMaterialSchema) {}
class SstCreatedResponse extends createZodDto(sstCreatedResponseSchema) {}
class SstLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Material de las pausas activas (B53): lo carga SST con su fuente y nadie más lo ve hasta que se
// publica.

@ApiTags('Seguridad y salud en el trabajo')
@Controller('v1/sst')
@ApiPermissionErrors()
export class BreakMaterialsController {
  constructor(
    @Inject(BreakMaterials) private readonly materials: BreakMaterials,
    @Inject(SstSupportLinks) private readonly supports: SstSupportLinks,
  ) {}

  @Get('breaks/materials')
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Todo el material de pausas activas, con borradores y retirado' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: SstManagedMaterialsResponse,
    description: 'Material',
  })
  async list(@CurrentPrincipal() principal: Principal): Promise<SstManagedMaterialsResponse> {
    return { data: await this.materials.list(principal) };
  }

  @Post('breaks/materials')
  @RequirePermission('sst.break.manage')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Crear un borrador de material' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SstCreatedResponse, description: 'Creado' })
  async create(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: SstSaveBreakMaterialBody,
  ): Promise<SstCreatedResponse> {
    return { id: await this.materials.create(principal, meta, idempotencyKeyFrom(key), input) };
  }

  @Patch('breaks/materials/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.break.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Editar un material en borrador o publicado' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SstSaveBreakMaterialBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.materials.update(principal, meta, target, input);
  }

  @Post('breaks/materials/:id/actions/publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.break.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Publicar un material' })
  async publish(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.materials.setStatus(principal, meta, target, 'published');
  }

  @Post('breaks/materials/:id/actions/retire')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.break.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Retirar un material; los registros no cambian' })
  async retire(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.materials.setStatus(principal, meta, target, 'retired');
  }

  @Post('breaks/materials/:id/file/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Abrir el archivo de un material' })
  @ZodResponse({ status: HttpStatus.OK, type: SstLinkResponse, description: 'Enlace temporal' })
  async file(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<SstLinkResponse> {
    return this.supports.breakMaterialFile(principal, meta, id, false);
  }
}
